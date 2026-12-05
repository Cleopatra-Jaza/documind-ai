import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { createOpenAI } from "@ai-sdk/openai"
import { streamText } from "ai"
import type { TextStreamPart } from "ai"
import OpenAI from "openai"

const oa = new OpenAI({ apiKey: process.env.OPENAI_API_KEY?.trim() })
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
  try {
    // Explicit OpenAI API key guard
    const openaiKey = process.env.OPENAI_API_KEY?.trim() || ""
    if (!openaiKey || !openaiKey.startsWith("sk-")) {
      return Response.json(
        {
          error:
            "Invalid OPENAI_API_KEY in server env (starts with: " +
            openaiKey.slice(0, 8) +
            "). Set a valid sk-... key in Vercel.",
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
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }
    const userId = user.id

    let body: {
      messages: { role: string; content: string; text?: string }[]
      workspaceId: string
      message?: string
      content?: string
    }
    try {
      body = await req.json()
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    const { messages, workspaceId } = body

    if (!workspaceId) {
      return Response.json({ error: "workspaceId is required" }, { status: 400 })
    }

    // Safely extract the user's prompt from multiple possible field names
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

    // Verify workspace ownership
    const { data: workspace, error: wsError } = await admin
      .from("workspaces")
      .select("id")
      .eq("id", workspaceId)
      .eq("user_id", userId)
      .single()
    if (wsError || !workspace) {
      return Response.json(
        { error: `Workspace not found or access denied: ${wsError?.message ?? "no workspace"}` },
        { status: 404 },
      )
    }

    // Check daily message limit — count by user's workspaces
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const { data: userWorkspaces, error: wsListError } = await admin
      .from("workspaces")
      .select("id")
      .eq("user_id", userId)

    if (wsListError) {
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
      return Response.json(
        { error: `Message limit check failed: ${msgCountError.message}` },
        { status: 500 },
      )
    }

    if ((msgCount ?? 0) >= MAX_MESSAGES_PER_DAY) {
      return Response.json(
        { error: `Daily message limit reached (${MAX_MESSAGES_PER_DAY} messages per day)` },
        { status: 403 },
      )
    }

    // Save user message
    const { error: userMsgError } = await admin.from("messages").insert({
      workspace_id: workspaceId,
      role: "user",
      content: trimmedText,
    })

    if (userMsgError) {
      return Response.json(
        { error: `Failed to save user message: ${userMsgError.message}` },
        { status: 500 },
      )
    }

    // Generate embedding for the question
    const embeddingRes = await oa.embeddings.create({
      model: "text-embedding-3-small",
      input: trimmedText,
    })
    const queryEmbedding = embeddingRes.data[0].embedding as number[]

    // Retrieve matching chunks filtered strictly by workspace
    const { data: chunks, error: rpcError } = await admin.rpc("match_document_chunks", {
      p_workspace_id: workspaceId,
      p_query_embedding: queryEmbedding,
      p_match_threshold: 0.45,
      p_match_count: 5,
    })

    if (rpcError) {
      return Response.json(
        { error: `Document search failed: ${rpcError.message}` },
        { status: 500 },
      )
    }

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
      model: createOpenAI({ apiKey: openaiKey }).chat("gpt-4o-mini"),
      system: systemWithContext,
      messages: messages.map((m) => ({
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      })),
    })

    // Transform TextStreamPart stream into plain text stream
    const textStream = result.stream.pipeThrough(
      new TransformStream<TextStreamPart<any>, string>({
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
    let streamError: Error | null = null

    const pump = (): Promise<any> => {
      return serverStream
        .getReader()
        .read()
        .then((result: ReadableStreamReadResult<string>) => {
          const { done, value } = result
          if (done) {
            return admin.from("messages").insert({
              workspace_id: workspaceId,
              role: "assistant",
              content: fullText || "I couldn't find the answer to that in your uploaded documents.",
            })
          }
          fullText += value ?? ""
          return pump()
        })
        .catch((err) => {
          streamError = err
        })
    }

    await pump()

    if (streamError) {
      console.error("Stream processing error:", streamError)
      // Still return the stream; DB persistence failure shouldn't break the response
    }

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
  } catch (err: any) {
    console.error("Chat API error:", err)
    return Response.json(
      { error: err?.message ?? "Internal server error" },
      { status: 500 },
    )
  }
}
