import { createServiceRoleClient } from "@/lib/supabase/admin"
import mammoth from "mammoth"
import { load as loadCheerio } from "cheerio"
import { generateText } from "ai"
import { embedTexts, googleGenAI } from "@/lib/gemini"
import { inngest } from "@/lib/inngest"
import { logger } from "@/lib/logger"
import { tryParsePdfWithLlamaParse } from "@/lib/llamaparse"

const CHUNK_SIZE = 800
const CHUNK_OVERLAP = 150
const SEPARATORS = ["\n## ", "\n### ", "\n\n", "\n", ". ", " "]
const ms = (start: number) => Math.round(performance.now() - start)

interface Chunk {
  content: string
  page_number: number
}

/**
 * Split text into atomic blocks. Consecutive markdown table rows (lines starting
 * with `|`) are kept together as a single block so tabular data is never split
 * mid-row during recursive splitting.
 */
function splitIntoAtomicBlocks(text: string): string[] {
  const lines = text.split("\n")
  const blocks: string[] = []
  let current: string[] = []
  let i = 0

  const flush = () => {
    if (current.length > 0) {
      blocks.push(current.join("\n"))
      current = []
    }
  }

  while (i < lines.length) {
    const line = lines[i]
    if (line.trim().startsWith("|")) {
      flush()
      const tableLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i])
        i++
      }
      blocks.push(tableLines.join("\n"))
    } else {
      current.push(line)
      i++
    }
  }
  flush()
  return blocks
}

/**
 * Recursively split text using the given separators in order, targeting
 * CHUNK_SIZE characters per chunk. Falls back to the next (finer) separator
 * when a piece is still too large, and ultimately to character-level splitting.
 */
function splitBlockRecursively(
  text: string,
  separators: string[],
  sepIndex: number,
  pageNumber: number,
): Chunk[] {
  if (text.length <= CHUNK_SIZE) {
    return [{ content: text, page_number: pageNumber }]
  }

  if (sepIndex >= separators.length) {
    return splitByCharacter(text, pageNumber)
  }

  const sep = separators[sepIndex]
  const parts = text.split(sep)

  // Separator not present in this block; try the next finer separator.
  if (parts.length <= 1) {
    return splitBlockRecursively(text, separators, sepIndex + 1, pageNumber)
  }

  const chunks: Chunk[] = []
  let buffer = ""

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    const piece = i < parts.length - 1 ? part + sep : part
    const combined = buffer ? buffer + piece : piece

    if (combined.length <= CHUNK_SIZE || buffer.length === 0) {
      buffer = combined
    } else {
      if (buffer.length > CHUNK_SIZE) {
        chunks.push(...splitBlockRecursively(buffer, separators, sepIndex + 1, pageNumber))
      } else {
        chunks.push({ content: buffer, page_number: pageNumber })
      }
      buffer = piece
    }
  }

  if (buffer.length > 0) {
    if (buffer.length > CHUNK_SIZE) {
      chunks.push(...splitBlockRecursively(buffer, separators, sepIndex + 1, pageNumber))
    } else {
      chunks.push({ content: buffer, page_number: pageNumber })
    }
  }

  return chunks
}

function splitByCharacter(text: string, pageNumber: number): Chunk[] {
  const chunks: Chunk[] = []
  let start = 0
  const len = text.length
  while (start < len) {
    const end = Math.min(start + CHUNK_SIZE, len)
    chunks.push({ content: text.slice(start, end), page_number: pageNumber })
    start = end
    if (start >= len) break
  }
  return chunks
}

/**
 * Append ~CHUNK_OVERLAP characters of the previous chunk's end to the start of
 * each subsequent chunk, reset at page boundaries so chunks never bleed across
 * pages.
 */
function applyOverlap(chunks: Chunk[]): Chunk[] {
  if (chunks.length <= 1) return chunks
  const result: Chunk[] = []
  let prevPage = -1
  let prevContent = ""
  for (const chunk of chunks) {
    let content = chunk.content
    if (chunk.page_number === prevPage && prevContent.length > 0) {
      content = prevContent.slice(-CHUNK_OVERLAP) + content
    }
    result.push({ content, page_number: chunk.page_number })
    prevPage = chunk.page_number
    prevContent = chunk.content
  }
  return result
}

function chunkText(text: string, pageNumber: number): Chunk[] {
  const blocks = splitIntoAtomicBlocks(text)
  const chunks: Chunk[] = []
  for (const block of blocks) {
    if (block.length === 0) continue
    chunks.push(...splitBlockRecursively(block, SEPARATORS, 0, pageNumber))
  }
  return applyOverlap(chunks)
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
          const llamaResult = await tryParsePdfWithLlamaParse(
            buffer,
            process.env.LLAMA_CLOUD_API_KEY,
            { route: "inngest/process-document", documentId, workspaceId, fileName, fileType },
          )
          if (llamaResult.usedLlamaParse) {
            return llamaResult.pageTexts
          }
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
