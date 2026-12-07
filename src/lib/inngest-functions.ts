import { createServiceRoleClient } from "@/lib/supabase/admin"
import mammoth from "mammoth"
import { load as loadCheerio } from "cheerio"
import { generateText } from "ai"
import { embedTexts, googleGenAI } from "@/lib/gemini"
import { inngest } from "@/lib/inngest"
import { logger } from "@/lib/logger"

const CHUNK_SIZE = 800
const CHUNK_OVERLAP = 150
const ms = (start: number) => Math.round(performance.now() - start)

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
    const nextStart = end - CHUNK_OVERLAP
    start = nextStart > start ? nextStart : end
    if (start >= len) break
    if (chunks.length > 200) break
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
    const cleaned = result.text.replace(/```json\s*/, "").replace(/```\s*$/, "").trim()
    try {
      parsed = JSON.parse(cleaned)
    } catch {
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

export const processDocument = inngest.createFunction(
  { id: "process-document", triggers: [{ event: "document/process" }], retries: 2 },
  async ({ event, step }) => {
    const totalStart = performance.now()
    const { documentId, workspaceId, fileName, fileType, fileBase64, url } = event.data as {
      documentId: string
      workspaceId: string
      fileName: string
      fileType: string
      fileBase64?: string | null
      url?: string | null
    }

    const admin = createServiceRoleClient()
    const log = logger.child({ route: "inngest/process-document", documentId, workspaceId, fileName, fileType })

    try {
      const extractStart = performance.now()
      const pageTexts = await step.run("extract-text", async () => {
        if (url) {
          const res = await fetch(url, { headers: { "User-Agent": "DocuMind AI Bot 1.0" } })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const html = await res.text()
          const $ = loadCheerio(html)
          $("script, style, nav, footer, header, noscript, iframe, svg").remove()
          const mainText = $("body").text().replace(/\s+/g, " ").trim().slice(0, 50000)
          return [{ pageNumber: 1, text: mainText }]
        }

        if (!fileBase64) throw new Error("Missing file content")
        const buffer = Buffer.from(fileBase64, "base64")
        const ext = (fileType || fileName.split(".").pop() || "").toLowerCase()

        if (ext === "pdf") {
          return await extractPdfText(buffer)
        }
        if (["txt", "md", "csv", "json"].includes(ext)) {
          return [{ pageNumber: 1, text: extractTextFile(buffer) }]
        }
        if (ext === "docx") {
          return [{ pageNumber: 1, text: await extractDocxText(buffer) }]
        }
        throw new Error(`Unsupported file type: .${ext}`)
      })
      const extractionMs = ms(extractStart)

      await step.run("update-page-count", async () => {
        await admin.from("documents").update({ page_count: pageTexts.length }).eq("id", documentId)
      })

      const allChunks: Chunk[] = []
      for (const pt of pageTexts) {
        allChunks.push(...chunkText(pt.text, pt.pageNumber))
      }

      if (allChunks.length === 0) {
        await admin.from("documents").update({ status: "ready" }).eq("id", documentId)
        log.info({ extractionMs, chunks: 0, totalMs: ms(totalStart) }, "document processed with no chunks")
        return { success: true, documentId, chunks: 0 }
      }

      const embedStart = performance.now()
      const embeddings = await step.run("generate-embeddings", async () => {
        return await embedTexts(allChunks.map((c) => c.content))
      })
      const embeddingMs = ms(embedStart)

      const insertStart = performance.now()
      await step.run("insert-chunks", async () => {
        const chunkRows = allChunks.map((chunk, i) => ({
          document_id: documentId,
          workspace_id: workspaceId,
          page_number: chunk.page_number,
          content: chunk.content,
          embedding: embeddings[i],
        }))

        const BATCH = 50
        for (let i = 0; i < chunkRows.length; i += BATCH) {
          const batch = chunkRows.slice(i, i + BATCH)
          const { error: insertError } = await admin.from("document_chunks").insert(batch)
          if (insertError) throw new Error(`Failed to insert chunks: ${insertError.message}`)
        }
      })
      const insertMs = ms(insertStart)

      await step.run("mark-ready", async () => {
        await admin.from("documents").update({ status: "ready" }).eq("id", documentId)
      })

      log.info({
        chunks: allChunks.length,
        pages: pageTexts.length,
        extractionMs,
        embeddingMs,
        insertMs,
        totalMs: ms(totalStart),
      }, "document processed")

      return { success: true, documentId, chunks: allChunks.length }
    } catch (err: unknown) {
      log.error({
        err: err instanceof Error ? { message: err.message, stack: err.stack } : String(err),
        totalMs: ms(totalStart),
      }, "document processing failed")
      await admin.from("documents").update({ status: "error" }).eq("id", documentId)
      throw err
    }
  }
)
