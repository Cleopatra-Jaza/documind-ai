import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { streamText } from "ai"
import type { TextStreamPart } from "ai"
import { embedText, googleGenAI } from "@/lib/gemini"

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
    // Explicit Gemini API key guard
    const geminiKey = process.env.GEMINI_API_KEY?.trim() || ""
    if (!geminiKey) {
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

    // Generate embedding for the question using Gemini
    const queryEmbedding = await embedText(trimmedText)

    // Retrieve matching chunks filtered strictly by workspace
    const { data: chunks, error: rpcError } = await admin.rpc("match_document_chunks", {
      p_workspace_id: workspaceId,
      p_query_embedding: queryEmbedding,
      p_match_threshold: 0.3,
      p_match_count: 5,
    })

    let contextChunks: Array<{
      document_id: string
      file_name: string
      page_number: number
      content: string
      similarity: number
    }> = []

    if (rpcError) {
      console.error("RPC error:", rpcError)
      // Fallback: fetch documents and their chunks directly for this workspace
      const { data: docs } = await admin
        .from("documents")
        .select("id, file_name")
        .eq("workspace_id", workspaceId)

      const docFileNames = new Map(
        (docs ?? []).map((d: any) => [d.id, d.file_name || "Uploaded Document"]),
      )

      const { data: fallbackChunks, error: fbError } = await admin
        .from("document_chunks")
        .select("document_id, page_number, content")
        .in(
          "document_id",
          docs ? docs.map((d: any) => d.id) : [],
        )
        .limit(8)

      if (!fbError && fallbackChunks) {
        contextChunks = fallbackChunks.map((c: any) => ({
          document_id: c.document_id,
          file_name: docFileNames.get(c.document_id) || "Uploaded Document",
          page_number: c.page_number,
          content: c.content,
          similarity: 0,
        }))
      }
    } else {
      contextChunks = (chunks ?? []).filter(
        (c: any) => c.file_name && c.page_number,
      ) as Array<{
        document_id: string
        file_name: string
        page_number: number
        content: string
        similarity: number
      }>
    }

    // If no chunks from RPC, fall back to fetching all chunks for this workspace's documents
    if (contextChunks.length === 0) {
      const { data: docs } = await admin
        .from("documents")
        .select("id, file_name")
        .eq("workspace_id", workspaceId)

      const docFileNames = new Map(
        (docs ?? []).map((d: any) => [d.id, d.file_name || "Uploaded Document"]),
      )

      if (docs && docs.length > 0) {
        const docIds = docs.map((d) => d.id)
        const { data: fallbackChunks, error: fbError } = await admin
          .from("document_chunks")
          .select("document_id, page_number, content")
          .in("document_id", docIds)
          .limit(8)

        if (!fbError && fallbackChunks) {
          contextChunks = fallbackChunks.map((c: any) => ({
            document_id: c.document_id,
            file_name: docFileNames.get(c.document_id) || "Uploaded Document",
            page_number: c.page_number,
            content: c.content,
            similarity: 0,
          }))
        }
      }
    }

    // Normalize and deduplicate citations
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

    const systemWithContext = `${SYSTEM_PROMPT}

RETRIEVED CONTEXT:
${contextText || "No relevant context found in your uploaded documents."}`

    const result = streamText({
      model: googleGenAI("gemini-2.5-flash"),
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
    let streamErrorMessage = ""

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
        .catch((err: any) => {
          streamErrorMessage = err?.message ?? String(err)
        })
    }

    await pump()

    if (streamErrorMessage) {
      console.error("Stream processing error:", streamErrorMessage)
    }

    // If no text was streamed but we had context, surface the error instead of
    // silently masking it as "I couldn't find the answer..."
    if (!fullText && contextChunks.length > 0) {
      console.error("Empty assistant response despite context:", streamErrorMessage)
      return Response.json(
        {
          error: `Assistant returned no answer.${streamErrorMessage ? ` Stream error: ${streamErrorMessage}` : ""}`,
        },
        { status: 500 },
      )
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
