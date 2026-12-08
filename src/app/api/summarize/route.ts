import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { generateText } from "ai"
import { googleGenAI } from "@/lib/gemini"

interface ChunkSummaryRow {
  page_number: number
  content: string
}

// Gemini 2.5 Flash pricing (per 1M tokens): input $0.075, output $0.30
const GEMINI_INPUT_COST_PER_TOKEN = 0.075 / 1_000_000
const GEMINI_OUTPUT_COST_PER_TOKEN = 0.30 / 1_000_000

function estimateTokenCost(promptTokens: number, completionTokens: number): number {
  return promptTokens * GEMINI_INPUT_COST_PER_TOKEN + completionTokens * GEMINI_OUTPUT_COST_PER_TOKEN
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const admin = createServiceRoleClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    let body: { workspaceId?: string; fileName?: string; documentId?: string }
    try {
      body = await req.json()
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    const { workspaceId, fileName, documentId } = body
    if (!workspaceId || (!fileName && !documentId)) {
      return Response.json({ error: "workspaceId and (fileName or documentId) are required" }, { status: 400 })
    }

    const { data: workspace, error: wsError } = await admin
      .from("workspaces")
      .select("id")
      .eq("id", workspaceId)
      .eq("user_id", user.id)
      .single()

    if (wsError || !workspace) {
      return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
    }

    let docQuery = admin
      .from("documents")
      .select("id, file_name")
      .eq("workspace_id", workspaceId)

    if (documentId) {
      docQuery = docQuery.eq("id", documentId)
    } else if (fileName) {
      docQuery = docQuery.eq("file_name", fileName)
    }

    const { data: docs, error: docsError } = await docQuery.limit(1)
    if (docsError || !docs || docs.length === 0) {
      return Response.json({ error: "Document not found" }, { status: 404 })
    }

    const doc = docs[0]

    const { data: chunks, error: chunksError } = await admin
      .from("document_chunks")
      .select("page_number, content")
      .eq("document_id", doc.id)
      .order("page_number", { ascending: true })
      .limit(40)

    if (chunksError) {
      return Response.json({ error: chunksError.message }, { status: 500 })
    }

    const context = (chunks ?? [])
      .map((c: ChunkSummaryRow) => `[Page ${c.page_number}] ${c.content}`)
      .join("\n\n")
      .slice(0, 12000)

    if (!context.trim()) {
      return Response.json({ error: "No document content found to summarize" }, { status: 400 })
    }

    const prompt = `Summarize the following document content for a busy professional.

Return ONLY valid JSON with this exact shape:
{"summary":"2-3 sentence executive summary","keyPoints":["point 1","point 2","point 3","point 4","point 5"]}

Rules:
- Keep summary concise and factual.
- keyPoints should be 3-5 short, concrete takeaways.
- No markdown fences, no extra keys.

DOCUMENT:
${context}`

    const result = await generateText({
      model: googleGenAI("gemini-2.5-flash"),
      prompt,
    })

    const promptTokens = result.usage.inputTokens ?? 0
    const completionTokens = result.usage.outputTokens ?? 0
    const totalTokens = result.usage.totalTokens ?? promptTokens + completionTokens
    const estimatedCost = estimateTokenCost(promptTokens, completionTokens)

    try {
      await admin.from("workspace_usage_logs").insert({
        workspace_id: workspaceId,
        user_id: user.id,
        model: "gemini-2.5-flash",
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: totalTokens,
        estimated_cost_usd: estimatedCost,
      })
    } catch {
      // usage logging must not break the response
    }

    const raw = (result.text ?? "").trim()
    let parsed: { summary?: string; keyPoints?: string[] } | null = null
    try {
      parsed = JSON.parse(raw)
    } catch {
      const match = raw.match(/\{[\s\S]*\}/)
      if (match) {
        try {
          parsed = JSON.parse(match[0])
        } catch {
          parsed = null
        }
      }
    }

    const summary = typeof parsed?.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim()
      : raw.slice(0, 500) || "Summary unavailable."

    const keyPoints = Array.isArray(parsed?.keyPoints)
      ? parsed!.keyPoints.filter((p): p is string => typeof p === "string" && p.trim().length > 0).slice(0, 5)
      : []

    return Response.json({
      summary,
      keyPoints: keyPoints.length > 0 ? keyPoints : ["No key points extracted."],
      fileName: doc.file_name,
    })
  } catch (err: unknown) {
    console.error("Summarize API error:", err)
    return Response.json({ error: err instanceof Error ? err.message : "Failed to summarize document" }, { status: 500 })
  }
}
