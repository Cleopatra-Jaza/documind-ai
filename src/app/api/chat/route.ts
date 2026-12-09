import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { generateText, streamText } from "ai"
import { embedText, googleGenAI } from "@/lib/gemini"
import { logger } from "@/lib/logger"
import { rateLimit } from "@/lib/ratelimit"
import { rerankChunks } from "@/lib/rerank"
import { semanticCache } from "@/lib/semantic-cache"
import { getWorkspaceAccess } from "@/lib/audit"

const MAX_MESSAGES_PER_DAY = 25

const SYSTEM_PROMPT = `You are DocuMind Assistant. Answer ONLY using the retrieved context chunks below.

STRICT RULES:
- If the answer cannot be found in the provided context, respond strictly with:
  "I couldn't find the answer to that in your uploaded documents."
  (and return no citations)
- Do not make up information or reference documents not in the context.
- Be concise and helpful.
- When the answer is in the context, cite the source document and page.`

const META_MARKER = "__DOCUMIND_META__"
const ms = (start: number) => Math.round(performance.now() - start)

// Gemini 2.5 Flash pricing (per 1M tokens): input $0.075, output $0.30
const GEMINI_INPUT_COST_PER_TOKEN = 0.075 / 1_000_000
const GEMINI_OUTPUT_COST_PER_TOKEN = 0.30 / 1_000_000

function estimateTokenCost(promptTokens: number, completionTokens: number, model: string): number {
  const isFlash = model.includes("flash")
  const inputRate = isFlash ? GEMINI_INPUT_COST_PER_TOKEN : GEMINI_INPUT_COST_PER_TOKEN
  const outputRate = isFlash ? GEMINI_OUTPUT_COST_PER_TOKEN : GEMINI_OUTPUT_COST_PER_TOKEN
  return promptTokens * inputRate + completionTokens * outputRate
}

interface ChunkRow {
  document_id: string
  file_name: string
  page_number: number
  content: string
}

interface DocumentRow {
  id: string
  file_name: string
}

export async function POST(req: Request) {
  const totalStart = performance.now()
  const log = logger.child({ route: "/api/chat" })
  let workspaceIdForLog: string | undefined
  let userIdForLog: string | undefined

  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim() || ""
    if (!geminiKey) {
      log.error({ durationMs: ms(totalStart) }, "chat request failed: missing GEMINI_API_KEY")
      return Response.json(
        {
          error:
            "Invalid GEMINI_API_KEY in server env. Set a valid Gemini API key in Vercel.",
        },
        { status: 500 }
      )
    }

    const supabase = await createClient()
    const admin = createServiceRoleClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) {
      log.warn({ durationMs: ms(totalStart), authError: authError?.message }, "chat unauthorized")
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }
    const userId = user.id
    userIdForLog = userId

    const rateLimitResult = await rateLimit(userId)
    if (!rateLimitResult.success) {
      const resetMs = rateLimitResult.reset ?? Date.now() + 60_000
      const retryAfter = Math.max(0, Math.ceil((resetMs - Date.now()) / 1000))
      log.warn(
        { durationMs: ms(totalStart), userId, retryAfter },
        "chat rate limited",
      )
      return Response.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      )
    }

    let body: {
      messages: { role: string; content: string; text?: string }[]
      workspaceId: string
      message?: string
      content?: string
      sessionId?: string
      compareDocumentIds?: string[]
    }
    try {
      body = await req.json()
    } catch {
      log.warn({ durationMs: ms(totalStart), userId }, "chat invalid JSON body")
      return Response.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    const { messages, workspaceId } = body
    const compareDocumentIds = Array.isArray(body.compareDocumentIds) ? body.compareDocumentIds.filter((x): x is string => typeof x === "string") : []
    workspaceIdForLog = workspaceId

    if (!workspaceId) {
      return Response.json({ error: "workspaceId is required" }, { status: 400 })
    }

    const lastMsg = messages?.[messages.length - 1]
    const userText =
      body.message ||
      body.content ||
      lastMsg?.content ||
      lastMsg?.text

    if (!userText || typeof userText !== "string" || !userText.trim()) {
      return Response.json({ error: "No user message provided" }, { status: 400 })
    }

    const trimmedText = userText.trim()
    const reqLog = log.child({ userId, workspaceId })

    const { data: workspace, error: wsError } = await admin
      .from("workspaces")
      .select("id")
      .eq("id", workspaceId)
      .single()

    if (wsError || !workspace) {
      reqLog.warn({ durationMs: ms(totalStart), err: wsError?.message }, "workspace not found")
      return Response.json({ error: "Workspace not found" }, { status: 404 })
    }

    const access = await getWorkspaceAccess(admin, workspaceId, userId)
    if (!access.hasAccess) {
      reqLog.warn({ userId, workspaceId }, "workspace access denied")
      return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
    }
    // All authenticated members (viewer/editor/admin) can chat

    // Create or resolve session
    const { sessionId } = body
    let resolvedSessionId = sessionId

    if (!resolvedSessionId) {
      const { data: newSession, error: sessionError } = await admin
        .from("chat_sessions")
        .insert({
          workspace_id: workspaceId,
          user_id: userId,
          title: trimmedText.slice(0, 45),
        })
        .select("id")
        .single()

      if (sessionError || !newSession) {
        reqLog.error({ durationMs: ms(totalStart), err: sessionError?.message }, "failed to create chat session")
        return Response.json({ error: "Failed to create chat session" }, { status: 500 })
      }
      resolvedSessionId = newSession.id
    } else {
      // Verify the session belongs to this workspace
      const { data: existingSession } = await admin
        .from("chat_sessions")
        .select("id")
        .eq("id", resolvedSessionId)
        .eq("workspace_id", workspaceId)
        .single()

      if (!existingSession) {
        return Response.json({ error: "Session not found or access denied" }, { status: 404 })
      }
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const { data: userWorkspaces, error: wsListError } = await admin
      .from("workspaces")
      .select("id")
      .eq("user_id", userId)

    if (wsListError) {
      reqLog.error({ durationMs: ms(totalStart), err: wsListError.message }, "failed to load workspaces")
      return Response.json(
        { error: `Failed to load workspaces: ${wsListError.message}` },
        { status: 500 },
      )
    }

    const workspaceIds = userWorkspaces?.map((w) => w.id) ?? []

    const { count: msgCount, error: msgCountError } = await admin
      .from("messages")
      .select("*", { count: "exact", head: true })
      .in("workspace_id", workspaceIds)
      .eq("role", "user")
      .gte("created_at", today.toISOString())

    if (msgCountError) {
      reqLog.error({ durationMs: ms(totalStart), err: msgCountError.message }, "message limit check failed")
      return Response.json(
        { error: `Message limit check failed: ${msgCountError.message}` },
        { status: 500 },
      )
    }

    if ((msgCount ?? 0) >= MAX_MESSAGES_PER_DAY) {
      reqLog.warn({ durationMs: ms(totalStart), msgCount }, "daily message limit reached")
      return Response.json(
        { error: `Daily message limit reached (${MAX_MESSAGES_PER_DAY} messages per day)` },
        { status: 403 },
      )
    }

    const { error: userMsgError } = await admin.from("messages").insert({
      workspace_id: workspaceId,
      session_id: resolvedSessionId,
      role: "user",
      content: trimmedText,
    })

    if (userMsgError) {
      reqLog.error({ durationMs: ms(totalStart), err: userMsgError.message }, "failed to save user message")
      return Response.json(
        { error: `Failed to save user message: ${userMsgError.message}` },
        { status: 500 },
      )
    }

    const retrievalStart = performance.now()
    const queryEmbedding = await embedText(trimmedText)
    const embeddingMs = ms(retrievalStart)

    let cacheHit = false
    let cacheMs = 0

    // Semantic cache check (before expensive retrieval/generation)
    const cacheStart = performance.now()
    const cached = await semanticCache.lookup(workspaceId, queryEmbedding)
    cacheMs = ms(cacheStart)

    if (cached) {
      cacheHit = true
      const { answer, citations: cachedCitations, suggestedQuestions: cachedQuestions } = cached
      const encoder = new TextEncoder()
      const cacheStream = new ReadableStream<Uint8Array>({
        async start(controller) {
          try {
            const chunkSize = 40
            for (let i = 0; i < answer.length; i += chunkSize) {
              controller.enqueue(encoder.encode(answer.slice(i, i + chunkSize)))
            }
            const metaPayload = META_MARKER + JSON.stringify({ citations: cachedCitations, suggestedQuestions: cachedQuestions })
            controller.enqueue(encoder.encode(metaPayload))
            controller.close()
          } catch (err) {
            controller.error(err)
          }
        },
      })
      await admin.from("messages").insert({
        workspace_id: workspaceId,
        role: "assistant",
        content: answer,
      })
      reqLog.info({ userId, workspaceId, cacheHit: true, cacheMs, totalMs: ms(totalStart) }, "chat cache hit")
      return new Response(cacheStream, {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" },
      })
    }

    const rpcStart = performance.now()
    const { data: chunks, error: rpcError } = await admin.rpc("hybrid_match_document_chunks", {
      p_workspace_id: workspaceId,
      p_query_text: trimmedText,
      p_query_embedding: queryEmbedding,
      p_match_count: 15,
      p_full_text_weight: 1,
      p_semantic_weight: 1,
      p_rrf_k: 50,
    })
    const rpcMs = ms(rpcStart)

    let rerankMs = 0

    let contextChunks: Array<{
      document_id: string
      file_name: string
      page_number: number
      content: string
      similarity: number
    }> = []

    if (rpcError) {
      reqLog.warn({ err: rpcError.message, rpcMs }, "hybrid RPC failed; using fallback chunks")
      const { data: docs } = await admin
        .from("documents")
        .select("id, file_name")
        .eq("workspace_id", workspaceId)

      const docFileNames = new Map(
        (docs ?? []).map((d: DocumentRow) => [d.id, d.file_name || "Uploaded Document"]),
      )

      const { data: fallbackChunks, error: fbError } = await admin
        .from("document_chunks")
        .select("document_id, page_number, content")
        .in("document_id", docs ? docs.map((d: DocumentRow) => d.id) : [])
        .limit(8)

      if (!fbError && fallbackChunks) {
        contextChunks = (fallbackChunks as ChunkRow[]).map((c: ChunkRow) => ({
          document_id: c.document_id,
          file_name: docFileNames.get(c.document_id) || "Uploaded Document",
          page_number: c.page_number,
          content: c.content,
          similarity: 0,
        }))
      } else if (fbError) {
        reqLog.warn({ err: fbError.message }, "fallback chunk query failed")
      }
    } else {
      const rpcChunks = (chunks ?? []).filter(
        (c: ChunkRow) => c.file_name && c.page_number,
      ) as Array<{
        document_id: string
        file_name: string
        page_number: number
        content: string
        similarity: number
      }>

      const rerankStart = performance.now()
      contextChunks = await rerankChunks(trimmedText, rpcChunks)
      rerankMs = ms(rerankStart)
    }

    if (contextChunks.length === 0) {
      const { data: docs } = await admin
        .from("documents")
        .select("id, file_name")
        .eq("workspace_id", workspaceId)

      const docFileNames = new Map(
        (docs ?? []).map((d: DocumentRow) => [d.id, d.file_name || "Uploaded Document"]),
      )

      if (docs && docs.length > 0) {
        const docIds = docs.map((d) => d.id)
        const { data: fallbackChunks, error: fbError } = await admin
          .from("document_chunks")
          .select("document_id, page_number, content")
          .in("document_id", docIds)
          .limit(8)

        if (!fbError && fallbackChunks) {
          contextChunks = (fallbackChunks as ChunkRow[]).map((c: ChunkRow) => ({
            document_id: c.document_id,
            file_name: docFileNames.get(c.document_id) || "Uploaded Document",
            page_number: c.page_number,
            content: c.content,
            similarity: 0,
          }))
        }
      }
    }

    // Multi-document comparison mode: ensure each selected doc is represented
    if (compareDocumentIds.length >= 2) {
      const { data: cmpDocs } = await admin
        .from("documents")
        .select("id, file_name")
        .eq("workspace_id", workspaceId)
        .in("id", compareDocumentIds)
      const cmpName = new Map((cmpDocs ?? []).map((d: DocumentRow) => [d.id, d.file_name || "Uploaded Document"]))
      const perDoc: typeof contextChunks = []
      for (const docId of compareDocumentIds.slice(0, 4)) {
        const { data: dchunks } = await admin
          .from("document_chunks")
          .select("document_id, page_number, content")
          .eq("document_id", docId)
          .limit(4)
        for (const c of (dchunks ?? []) as ChunkRow[]) {
          perDoc.push({
            document_id: c.document_id,
            file_name: cmpName.get(c.document_id) || "Uploaded Document",
            page_number: c.page_number,
            content: c.content,
            similarity: 0,
          })
        }
      }
      if (perDoc.length > 0) contextChunks = perDoc
    }

    const retrievalMs = ms(retrievalStart)

    const seen = new Set<string>()
    const citations = contextChunks
      .filter((c) => c.file_name && c.page_number)
      .filter((c) => {
        const key = `${c.file_name}_${c.page_number}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .map((c) => ({
        documentId: c.document_id,
        fileName: c.file_name,
        pageNumber: c.page_number,
        snippet: c.content.slice(0, 160),
      }))

    const contextText = contextChunks
      .map((c) => `[${c.file_name} p.${c.page_number}] ${c.content}`)
      .join("\n\n")

    const suggestedQuestions: string[] = []
    const lowerCtx = contextText.toLowerCase()
    if (lowerCtx.includes("remote")) suggestedQuestions.push("What are the core collaboration hours?")
    if (lowerCtx.includes("equipment") || lowerCtx.includes("stipend"))
      suggestedQuestions.push("How do I claim the equipment stipend?")
    if (lowerCtx.includes("submit")) suggestedQuestions.push("How do I submit a remote work request?")
    while (suggestedQuestions.length < 3) {
      suggestedQuestions.push("What other policies are covered in this document?")
    }

    // Generate dynamic suggested questions using Gemini based on retrieved context
    let dynamicQuestions: string[] = []
    const suggestionsStart = performance.now()
    try {
      const genResult = await generateText({
        model: googleGenAI("gemini-2.5-flash"),
        system: `You are a helpful assistant that generates exactly 3 short, relevant follow-up questions based on the provided document context. Return ONLY a JSON array of 3 short question strings, no markdown, no extra text.`,
        messages: [
          { role: "user", content: `Based on this document context, generate 3 short follow-up questions:\n\n${contextText.slice(0, 2000)}` },
        ],
      })
      dynamicQuestions = JSON.parse(genResult.text ?? "[]")
    } catch (err) {
      reqLog.warn({ err: err instanceof Error ? err.message : String(err) }, "suggested question generation failed; using fallback")
    }
    const suggestionsMs = ms(suggestionsStart)

    const finalQuestions = dynamicQuestions.length > 0 ? dynamicQuestions : suggestedQuestions

    const compareInstruction = compareDocumentIds.length >= 2
      ? "\n\nCOMPARISON MODE: The user selected multiple documents. Structure a clear side-by-side comparison with document names and page citations. Highlight key differences and similarities."
      : ""

    const systemWithContext = `${SYSTEM_PROMPT}${compareInstruction}

RETRIEVED CONTEXT:
${contextText || "No relevant context found in your uploaded documents."}`

    const validMessages = (messages ?? [])
      .map((m) => ({
        role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        content: String(m.content || m.text || "").trim(),
      }))
      .filter((m) => m.content.length > 0)

    if (validMessages.length === 0) {
      validMessages.push({ role: "user", content: trimmedText })
    }

    const encoder = new TextEncoder()
    let fullAnswer = ""
    const generationStart = performance.now()

    const runStream = async (modelName: string) => {
      const result = await streamText({
        model: googleGenAI(modelName),
        system: systemWithContext,
        messages: validMessages,
        onFinish: async ({ usage }) => {
          const promptTokens = usage.inputTokens ?? 0
          const completionTokens = usage.outputTokens ?? 0
          const totalTokens = usage.totalTokens ?? promptTokens + completionTokens
          const estimatedCost = estimateTokenCost(promptTokens, completionTokens, modelName)

          try {
            await admin.from("workspace_usage_logs").insert({
              workspace_id: workspaceId,
              user_id: userId,
              model: modelName,
              prompt_tokens: promptTokens,
              completion_tokens: completionTokens,
              total_tokens: totalTokens,
              estimated_cost_usd: estimatedCost,
            })
          } catch {
            // usage logging must not break streaming
          }
        },
      })

      return new ReadableStream<Uint8Array>({
        async start(controller) {
          try {
            for await (const delta of result.textStream) {
              if (!delta) continue
              fullAnswer += delta
              controller.enqueue(encoder.encode(delta))
            }

            const answerText = fullAnswer.trim() || "I couldn't find the answer to that in your uploaded documents."

            await admin.from("messages").insert({
              workspace_id: workspaceId,
              session_id: resolvedSessionId,
              role: "assistant",
              content: answerText,
            })

            try {
              await semanticCache.store(workspaceId, queryEmbedding, {
                answer: answerText,
                citations,
                suggestedQuestions: finalQuestions,
              })
            } catch (err) {
              reqLog.warn({ err: err instanceof Error ? err.message : String(err) }, "semantic cache store failed")
            }

            const metaPayload = META_MARKER + JSON.stringify({ citations, suggestedQuestions: finalQuestions })
            controller.enqueue(encoder.encode(metaPayload))
            controller.close()

            reqLog.info({
              userId,
              workspaceId,
              model: modelName,
              citations: citations.length,
              chunks: contextChunks.length,
              embeddingMs,
              rpcMs,
              rerankMs,
              cacheHit,
              cacheMs,
              retrievalMs,
              suggestionsMs,
              generationMs: ms(generationStart),
              totalMs: ms(totalStart),
            }, "chat request completed")
          } catch (err) {
            reqLog.error({
              err: err instanceof Error ? { message: err.message, stack: err.stack } : String(err),
              model: modelName,
              retrievalMs,
              generationMs: ms(generationStart),
              totalMs: ms(totalStart),
            }, "chat streaming failed")
            controller.error(err)
          }
        },
      })
    }

    let stream: ReadableStream<Uint8Array>
    try {
      stream = await runStream("gemini-2.5-flash")
    } catch (err: unknown) {
      reqLog.warn({ err: err instanceof Error ? err.message : String(err), retrievalMs, totalMs: ms(totalStart) }, "gemini-2.5-flash stream setup failed; trying fallback")
      try {
        stream = await runStream("gemini-2.5-flash")
      } catch (err2: unknown) {
        reqLog.error({ err: err2 instanceof Error ? { message: err2.message, stack: err2.stack } : String(err2), retrievalMs, totalMs: ms(totalStart) }, "chat generation failed")
        return Response.json(
          { error: err2 instanceof Error ? err2.message : "Chat generation failed" },
          { status: 500 },
        )
      }
    }

    return new Response(stream, {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-cache",
      },
    })
  } catch (err: unknown) {
    logger.error({
      route: "/api/chat",
      userId: userIdForLog,
      workspaceId: workspaceIdForLog,
      durationMs: ms(totalStart),
      err: err instanceof Error ? { message: err.message, stack: err.stack } : String(err),
    }, "chat request failed")
    return Response.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 },
    )
  }
}
