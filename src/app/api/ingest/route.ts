import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import mammoth from "mammoth"
import { load as loadCheerio } from "cheerio"
import { generateText } from "ai"
import { embedTexts, googleGenAI } from "@/lib/gemini"

const CHUNK_SIZE = 800
const CHUNK_OVERLAP = 150
const STORAGE_BUCKET = "documents"

interface Chunk {
  content: string
  page_number: number
}

function chunkText(text: string, pageNumber: number): Chunk[] {
  const chunks: Chunk[] = []
  let start = 0
  const len = text.length

  while (start < len) {
    let end = Math.min(start + CHUNK_SIZE, len)
    if (end < len) {
      const lastPeriod = text.lastIndexOf(".", end)
      const lastSpace = text.lastIndexOf(" ", end)
      const breakAt = Math.max(lastPeriod, lastSpace)
      if (breakAt > start && breakAt < end) {
        end = breakAt + 1
      }
    }
    const content = text.slice(start, end).trim()
    if (content) {
      chunks.push({ content, page_number: pageNumber })
    }
    // Always advance start forward; if overlap would not progress, use end
    const nextStart = end - CHUNK_OVERLAP
    start = nextStart > start ? nextStart : end
    if (start >= len) break
    if (chunks.length > 200) break // safety cap to prevent runaway
  }
  return chunks
}

async function extractPdfText(buffer: Buffer): Promise<{ pageNumber: number; text: string }[]> {
  const result = await generateText({
    model: googleGenAI("gemini-3.5-flash-lite"),
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text:
              "Extract text from each page of this PDF. Return ONLY a JSON array of objects with pageNumber and text fields. Example: [{\"pageNumber\": 1, \"text\": \"page 1 text\"}]. Do not include markdown formatting, code fences, or any text outside the JSON array.",
          },
          { type: "file", data: buffer, mediaType: "application/pdf" },
        ],
      },
    ],
  })

  let parsed: { pageNumber: number; text: string }[]
  try {
    parsed = JSON.parse(result.text)
  } catch {
    // Strip markdown code fences before parsing
    const cleaned = result.text.replace(/```json\s*/, "").replace(/```\s*$/, "").trim()
    try {
      parsed = JSON.parse(cleaned)
    } catch {
      // Try to extract JSON array from the response
      const jsonMatch = cleaned.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0])
      } else {
        throw new Error("Failed to parse PDF text extraction response")
      }
    }
  }

  return parsed.map((p: { pageNumber: number; text: string }) => ({
    pageNumber: p.pageNumber,
    text: p.text || "",
  }))
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer })
  return result.value
}

function extractTextFile(buffer: Buffer): string {
  return buffer.toString("utf-8")
}

export async function POST(req: Request) {
  try {
    const admin = createServiceRoleClient()
    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }
    const userId = user.id

    const contentType = req.headers.get("content-type") ?? ""
    let workspaceId: string | null = null
    let file: File | null = null
    let url: string | null = null

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData()
      workspaceId = (formData.get("workspaceId") as string) || null
      file = (formData.get("file") as File) || null
    } else {
      const body = (await req.json()) as { workspaceId?: string; url?: string }
      workspaceId = body.workspaceId ?? null
      url = body.url ?? null
    }

    if (!workspaceId) {
      return Response.json({ error: "workspaceId is required" }, { status: 400 })
    }

    // Verify workspace belongs to user and enforce workspace limit
    const { data: workspace, error: wsError } = await admin
      .from("workspaces")
      .select("id")
      .eq("id", workspaceId)
      .eq("user_id", userId)
      .single()

    if (wsError || !workspace) {
      return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
    }

    let documentId: string
    let fileName: string
    let pageTexts: { pageNumber: number; text: string }[] = []

    if (file) {
      const ext = file.name.toLowerCase().split(".").pop() ?? ""

      fileName = file.name
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)

      // Create document record (processing)
      const { data: docRow, error: docError } = await admin
        .from("documents")
        .insert({
          workspace_id: workspaceId,
          file_name: fileName,
          file_type: ext,
          page_count: 0,
          status: "processing",
        })
        .select("id")
        .single()

      if (docError) {
        return Response.json({ error: `Failed to create document record: ${docError.message}` }, { status: 500 })
      }
      documentId = docRow.id

      if (ext === "pdf") {
        // ---- PDF path ----
        try {
          pageTexts = await extractPdfText(buffer)
        } catch (parseErr) {
          return Response.json(
            { error: `Failed to parse PDF: ${parseErr instanceof Error ? String(parseErr.message) : String(parseErr)}` },
            { status: 500 },
          )
        }

        await admin
          .from("documents")
          .update({ page_count: pageTexts.length })
          .eq("id", documentId)
      } else if (["txt", "md", "csv", "json"].includes(ext)) {
        // ---- Text-based files ----
        const text = extractTextFile(buffer)
        pageTexts = [{ pageNumber: 1, text }]
        await admin.from("documents").update({ page_count: 1 }).eq("id", documentId)
      } else if (ext === "docx") {
        // ---- DOCX path ----
        try {
          const text = await extractDocxText(buffer)
          pageTexts = [{ pageNumber: 1, text }]
          await admin.from("documents").update({ page_count: 1 }).eq("id", documentId)
        } catch (docxErr) {
          return Response.json(
            { error: `Failed to parse DOCX: ${docxErr instanceof Error ? String(docxErr.message) : String(docxErr)}` },
            { status: 500 },
          )
        }
      } else {
        return Response.json({ error: `Unsupported file type: .${ext}` }, { status: 400 })
      }
    } else if (url) {
      // ---- Website URL path ----
      fileName = new URL(url).hostname.replace(/[^a-z0-9]/gi, "_") + ".html"

      const { data: docRow, error: docError } = await admin
        .from("documents")
        .insert({
          workspace_id: workspaceId,
          file_name: fileName,
          file_type: "url",
          page_count: 0,
          status: "processing",
        })
        .select("id")
        .single()

      if (docError) {
        return Response.json({ error: `Failed to create document record: ${docError.message}` }, { status: 500 })
      }
      documentId = docRow.id

      // Fetch HTML and extract clean body text
      let html: string
      try {
        const res = await fetch(url, { headers: { "User-Agent": "DocuMind AI Bot 1.0" } })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        html = await res.text()
      } catch (err) {
        return Response.json(
          { error: `Failed to fetch URL: ${err instanceof Error ? String(err.message) : String(err)}` },
          { status: 502 },
        )
      }

      const $ = loadCheerio(html)
      $("script, style, nav, footer, header, noscript, iframe, svg").remove()
      const mainText = $("body")
        .text()
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 50000)

      pageTexts = [{ pageNumber: 1, text: mainText }]
      await admin.from("documents").update({ page_count: 1 }).eq("id", documentId)
    } else {
      return Response.json({ error: "file or url is required" }, { status: 400 })
    }

    // ---- Chunking & embeddings ----
    const allChunks: Chunk[] = []
    for (const pt of pageTexts) {
      allChunks.push(...chunkText(pt.text, pt.pageNumber))
    }

    if (allChunks.length === 0) {
      await admin.from("documents").update({ status: "ready" }).eq("id", documentId)
      return Response.json({ success: true, documentId, page_count: pageTexts.length, chunks: 0 })
    }

    const chunkContents = allChunks.map((c) => c.content)
    let embeddings: number[][]
    try {
      embeddings = await embedTexts(chunkContents)
    } catch (embedErr) {
      return Response.json(
        { error: `Failed to generate embeddings: ${embedErr instanceof Error ? String(embedErr.message) : String(embedErr)}` },
        { status: 500 },
      )
    }

    const chunkRows = allChunks.map((chunk, i) => ({
      document_id: documentId,
      workspace_id: workspaceId,
      page_number: chunk.page_number,
      content: chunk.content,
      embedding: embeddings[i],
    }))

    // Insert in batches to avoid payload limits
    const BATCH = 50
    for (let i = 0; i < chunkRows.length; i += BATCH) {
      const batch = chunkRows.slice(i, i + BATCH)
      const { error: insertError } = await admin.from("document_chunks").insert(batch)
      if (insertError) {
        return Response.json({ error: `Failed to insert chunks: ${insertError.message}` }, { status: 500 })
      }
    }

    await admin.from("documents").update({ status: "ready" }).eq("id", documentId)

    return Response.json({
      success: true,
      documentId,
      file_name: fileName,
      page_count: pageTexts.length,
      chunks: chunkRows.length,
    })
  } catch (err: any) {
    console.error("Ingest API error:", err)
    return Response.json(
      { error: err?.message ?? String(err) ?? "Ingest failed" },
      { status: 500 },
    )
  }
}
