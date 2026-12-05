import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { openai } from "@ai-sdk/openai"
import { streamText } from "ai"
import type { TextStreamPart, ToolSet } from "ai"
import OpenAI from "openai"

const oa = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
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

export async function POST(req: Request) {
  const supabase = await createClient()
  const admin = createServiceRoleClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }
  const userId = user.id

  let body: { messages: { role: string; content: string }[]; workspaceId: string }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const { messages, workspaceId } = body
  const userMessage = messages[messages.length - 1]

  if (!workspaceId) {
    return Response.json({ error: "workspaceId is required" }, { status: 400 })
  }
  if (!userMessage || userMessage.role !== "user") {
    return Response.json({ error: "No user message provided" }, { status: 400 })
  }

  // Verify workspace ownership
  const { data: workspace, error: wsError } = await admin
    .from("workspaces")
    .select("id")
    .eq("id", workspaceId)
    .eq("user_id", userId)
    .single()
  if (wsError || !workspace) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }

  // Check daily message limit
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const { count: msgCount } = await admin
    .from("messages")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", today.toISOString())

  if ((msgCount ?? 0) >= MAX_MESSAGES_PER_DAY) {
    return Response.json(
      { error: "Daily message limit reached (25 messages per day)" },
      { status: 403 }
    )
  }

  // Save user message
  await admin.from("messages").insert({
    user_id: userId,
    workspace_id: workspaceId,
    role: "user",
    content: userMessage.content,
  })

  // Generate embedding for the question
  const embeddingRes = await oa.embeddings.create({
    model: "text-embedding-3-small",
    input: userMessage.content,
  })
  const queryEmbedding = embeddingRes.data[0].embedding as number[]

  // Retrieve matching chunks filtered strictly by workspace
  const { data: chunks } = await admin.rpc("match_document_chunks", {
    p_workspace_id: workspaceId,
    p_query_embedding: queryEmbedding,
    p_match_threshold: 0.45,
    p_match_count: 5,
  })

  const contextChunks = (chunks ?? []) as Array<{
    document_id: string
    file_name: string
    page_number: number
    content: string
    similarity: number
  }>

  const contextText = contextChunks
    .map((c) => `[${c.file_name} p.${c.page_number}] ${c.content}`)
    .join("\n\n")

  const citations = contextChunks.map((c) => ({
    documentId: c.document_id,
    fileName: c.file_name,
    pageNumber: c.page_number,
    snippet: c.content.slice(0, 300),
  }))

  const suggestedQuestions: string[] = []
  const lowerCtx = contextText.toLowerCase()
  if (lowerCtx.includes("remote")) suggestedQuestions.push("What are the core collaboration hours?")
  if (lowerCtx.includes("equipment") || lowerCtx.includes("stipend"))
    suggestedQuestions.push("How do I claim the equipment stipend?")
  if (lowerCtx.includes("submit")) suggestedQuestions.push("How do I submit a remote work request?")
  while (suggestedQuestions.length < 3) {
    suggestedQuestions.push("What other policies are covered in this document?")
  }

  const systemWithContext = `${SYSTEM_PROMPT}

RETRIEVED CONTEXT:
${contextText || "No relevant context found in your uploaded documents."}`

  const result = streamText({
    model: openai("gpt-4o-mini"),
    system: systemWithContext,
    messages: messages.map((m) => ({
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    })),
  })

  // Transform TextStreamPart stream into plain text stream
  const textStream = result.stream.pipeThrough(
    new TransformStream<TextStreamPart<ToolSet>, string>({
      transform(chunk, controller) {
        if (chunk.type === "text-delta") {
          controller.enqueue(chunk.text)
        }
      },
    }),
  )

  const [clientStream, serverStream] = textStream.tee()

  // Collect full text for DB persistence
  let fullText = ""
  const pump = () => {
    serverStream
      .getReader()
      .read()
      .then((result: ReadableStreamReadResult<string>) => {
        const { done, value } = result
        if (done) {
          void Promise.resolve()
            .then(() =>
              admin.from("messages").insert({
                user_id: userId,
                workspace_id: workspaceId,
                role: "assistant",
                content: fullText,
                citations,
                suggested_questions: suggestedQuestions.slice(0, 3),
              })
            )
            .then(() => {})
            .catch(() => {})
          return
        }
        fullText += value ?? ""
        pump()
      })
  }
  pump()

  // Encode text stream + append metadata marker at end
  const textEncoder = new TextEncoder()
  const byteStream = clientStream.pipeThrough(
    new TransformStream<string, Uint8Array>({
      transform(chunk, controller) {
        controller.enqueue(textEncoder.encode(chunk))
      },
    }),
  )

  const metaPayload = textEncoder.encode(
    META_MARKER + JSON.stringify({ citations, suggestedQuestions }),
  )

  const finalStream = byteStream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        controller.enqueue(chunk)
      },
      flush(controller) {
        controller.enqueue(metaPayload)
      },
    }),
  )

  return new Response(finalStream, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  })
}
