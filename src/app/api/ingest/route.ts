import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { PDFParse } from "pdf-parse"
import { load as loadCheerio } from "cheerio"
import { embedTexts } from "@/lib/gemini"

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
    start = end - CHUNK_OVERLAP
    if (start < 0) start = 0
    if (start >= len) break
  }
  return chunks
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
    let storage_path: string | null = null

    if (file) {
      // ---- PDF path ----
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        return Response.json({ error: "Only PDF files are supported" }, { status: 400 })
      }

      fileName = file.name
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)

      // Create document record (uploading)
      const { data: docRow, error: docError } = await admin
        .from("documents")
        .insert({
          workspace_id: workspaceId,
          file_name: fileName,
          file_type: "pdf",
          page_count: 0,
          storage_path: null,
          status: "uploading",
        })
        .select("id")
        .single()

      if (docError) {
        return Response.json({ error: `Failed to create document record: ${docError.message}` }, { status: 500 })
      }
      documentId = docRow.id

      // Upload raw file to Supabase storage (non-fatal: continue indexing even if storage fails)
      try {
        const storagePath = `${userId}/${documentId}/${fileName}`
        const { error: uploadError } = await admin.storage
          .from(STORAGE_BUCKET)
          .upload(storagePath, buffer, { contentType: file.type, upsert: true })

        if (uploadError) {
          console.warn(`Storage upload failed for ${fileName}: ${uploadError.message}`)
        } else {
          storage_path = storagePath
        }
      } catch (uploadErr) {
        console.warn(`Storage upload threw for ${fileName}:`, uploadErr)
      }

      await admin
        .from("documents")
        .update({ storage_path, status: "processing" })
        .eq("id", documentId)

      // Extract text page-by-page (pageNumber: 1, 2, 3...)
      try {
        const parser = new PDFParse({ data: buffer })
        const textResult = await parser.getText()
        pageTexts = (textResult.pages as { num: number; text: string }[]).map((p) => ({
          pageNumber: p.num,
          text: p.text || "",
        }))
      } catch (parseErr) {
        return Response.json(
          { error: `Failed to parse PDF: ${parseErr instanceof Error ? parseErr.message : String(parseErr)}` },
          { status: 500 },
        )
      }

      await admin
        .from("documents")
        .update({ page_count: pageTexts.length })
        .eq("id", documentId)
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
          storage_path: url,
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
          { error: `Failed to fetch URL: ${err instanceof Error ? err.message : String(err)}` },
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
        { error: `Failed to generate embeddings: ${embedErr instanceof Error ? embedErr.message : String(embedErr)}` },
        { status: 500 },
      )
    }

    const chunkRows = allChunks.map((chunk, i) => ({
      document_id: documentId,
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
      { error: err?.message ?? "Ingest failed" },
      { status: 500 },
    )
  }
}
