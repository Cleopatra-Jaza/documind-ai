import { logger } from "@/lib/logger"

const LLAMA_PARSE_UPLOAD_URL = "https://api.cloud.llamaindex.ai/api/parsing/upload"
const LLAMA_PARSE_JOB_BASE = "https://api.cloud.llamaindex.ai/api/parsing/job"

interface LlamaParseOptions {
  pollIntervalMs?: number
  maxPollAttempts?: number
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function uploadPdf(buffer: Buffer, apiKey: string): Promise<string> {
  const formData = new FormData()
  formData.append("file", new Blob([buffer as unknown as BlobPart], { type: "application/pdf" }), "document.pdf")
  formData.append("result_type", "markdown")

  const res = await fetch(LLAMA_PARSE_UPLOAD_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(`LlamaParse upload failed (${res.status}): ${text}`)
  }
  const data = await res.json()
  const jobId: string | undefined = data.id ?? data.jobId
  if (!jobId) {
    throw new Error(`LlamaParse upload response missing job id: ${JSON.stringify(data)}`)
  }
  return jobId
}

async function pollJobStatus(
  jobId: string,
  apiKey: string,
  options: LlamaParseOptions,
): Promise<{ status: string; error?: string }> {
  const maxAttempts = options.maxPollAttempts ?? 60
  const interval = options.pollIntervalMs ?? 2000
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(interval)
    const res = await fetch(`${LLAMA_PARSE_JOB_BASE}/${jobId}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    })
    if (!res.ok) {
      const text = await res.text().catch(() => "")
      throw new Error(`LlamaParse status poll failed (${res.status}): ${text}`)
    }
    const data = await res.json()
    const status: string = data.status ?? data.state ?? "PENDING"
    if (status === "SUCCESS") return { status }
    if (status === "FAILED" || status === "ERROR") {
      return { status, error: data.error ?? "LlamaParse job failed" }
    }
    // PENDING / RUNNING / QUEUED -> keep polling
  }
  throw new Error("LlamaParse job timed out")
}

async function fetchJobResultText(jobId: string, apiKey: string): Promise<string> {
  const res = await fetch(`${LLAMA_PARSE_JOB_BASE}/${jobId}/result/text`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(`LlamaParse result fetch failed (${res.status}): ${text}`)
  }
  return (await res.text()) ?? ""
}

/**
 * Split LlamaParse markdown output into per-page chunks. LlamaParse separates
 * pages with `---\n` (or `\n---\n`, form feeds, or `=---=` rule lines).
 */
function splitMarkdownIntoPages(markdown: string): { pageNumber: number; text: string }[] {
  const pageSeparators = [/\n\s*---\s*\n/, /\n\s*={3,}\s*\n/, /\f/]
  let pages: string[] = [markdown]
  for (const sep of pageSeparators) {
    const split = markdown.split(sep)
    if (split.length > 1) {
      pages = split
      break
    }
  }
  return pages
    .map((text, idx) => ({ pageNumber: idx + 1, text: text.trim() }))
    .filter((p) => p.text.length > 0)
}

export async function parsePdfWithLlamaParse(
  buffer: Buffer,
  apiKey: string,
  options: LlamaParseOptions = {},
): Promise<{ pageNumber: number; text: string }[]> {
  const jobId = await uploadPdf(buffer, apiKey)
  const statusResult = await pollJobStatus(jobId, apiKey, options)
  if (statusResult.status !== "SUCCESS") {
    throw new Error(statusResult.error ?? "LlamaParse job did not succeed")
  }
  const markdown = await fetchJobResultText(jobId, apiKey)
  return splitMarkdownIntoPages(markdown)
}

export async function tryParsePdfWithLlamaParse(
  buffer: Buffer,
  apiKey: string | undefined,
  log: Parameters<typeof logger.child>[0],
): Promise<{ pageTexts: { pageNumber: number; text: string }[]; usedLlamaParse: boolean }> {
  if (!apiKey) {
    log.warn({ step: "extract-text" }, "LLAMA_CLOUD_API_KEY not set; falling back to Gemini inlineData PDF extraction")
    return { pageTexts: [], usedLlamaParse: false }
  }
  try {
    const pageTexts = await parsePdfWithLlamaParse(buffer, apiKey)
    log.info({ step: "extract-text", pages: pageTexts.length }, "LlamaParse PDF extraction succeeded")
    return { pageTexts, usedLlamaParse: true }
  } catch (err) {
    log.warn(
      { err: err instanceof Error ? err.message : String(err), step: "extract-text" },
      "LlamaParse extraction failed; falling back to Gemini inlineData PDF extraction",
    )
    return { pageTexts: [], usedLlamaParse: false }
  }
}
