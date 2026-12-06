import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { embedTexts } from "@/lib/gemini"

const DEMO_EMAIL = "demo@documind.ai"
const DEMO_PASSWORD = "documind-demo-2026"

const MAX_WORKSPACES = 3
const MAX_MESSAGES_PER_DAY = 25

const WORKSPACES = [
  {
    name: "HR Policies",
    documents: [{ fileName: "Policy.pdf", pageCount: 6 }],
  },
  {
    name: "Product Docs",
    documents: [{ fileName: "Product_Specs.pdf", pageCount: 4 }],
  },
]

const DOC_CHUNKS: Record<string, { page: number; content: string }[]> = {
  "Policy.pdf": [
    {
      page: 4,
      content:
        "Remote work is available to all full-time employees after completing a 90-day onboarding period. Eligible employees may work remotely up to three days per week, subject to manager approval. Employees approved for remote work must maintain core collaboration hours from 10:00 AM to 4:00 PM in their local time zone. A one-time equipment stipend of up to $500 is available for approved home office setups.",
    },
    {
      page: 1,
      content:
        "Welcome to the DocuMind HR Policy handbook. This document outlines the core policies governing employment, conduct, and benefits across the organization.",
    },
  ],
  "Product_Specs.pdf": [
    {
      page: 1,
      content:
        "Product Specifications v2.0 - Overview of core features, architecture, and technical requirements.",
    },
  ],
}

export async function POST() {
  const admin = createServiceRoleClient()
  const supabase = await createClient()

  // 1. Ensure demo user exists in auth
  const { data: users } = await admin.auth.admin.listUsers()
  const allUsers = (users as { users: { email?: string | undefined; id: string }[] } | null)?.users ?? []
  let demoUser = allUsers.find((u) => u.email === DEMO_EMAIL)

  if (!demoUser) {
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: "Demo User" },
    })
    if (createError) {
      return Response.json({ error: createError.message }, { status: 500 })
    }
    demoUser = created.user
  }

  if (!demoUser) {
    return Response.json({ error: "Failed to resolve demo user" }, { status: 500 })
  }

  const userId = demoUser.id

  // 2. Sign in via anon client so session cookie is set for the browser
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  })
  if (signInError) {
    return Response.json({ error: signInError.message }, { status: 500 })
  }

  // 3. Enforce workspace limit (max 3 per user) before seeding
  const { data: existingWorkspaces, error: wsError } = await admin
    .from("workspaces")
    .select("id, name")
    .eq("user_id", userId)

  if (wsError) {
    return Response.json({ error: wsError.message }, { status: 500 })
  }

  const existingCount = existingWorkspaces?.length ?? 0
  if (existingCount >= MAX_WORKSPACES) {
    return Response.json({
      success: true,
      userId,
      workspaces: existingWorkspaces,
      message: "Demo user already at workspace limit",
    })
  }

  // 4. Ensure workspaces exist
  const workspaces = existingWorkspaces ?? []
  if (existingCount === 0) {
    for (const ws of WORKSPACES) {
      if (workspaces.length >= MAX_WORKSPACES) break

      const { data: wsRow, error: insertWsError } = await admin
        .from("workspaces")
        .insert({ user_id: userId, name: ws.name })
        .select("id, name")
        .single()

      if (insertWsError) {
        return Response.json({ error: insertWsError.message }, { status: 500 })
      }

      const workspaceId = wsRow.id
      workspaces.push({ ...wsRow, id: workspaceId })
    }
  }

  // 5. Ensure documents and chunks exist for each workspace (seed if missing)
  for (const ws of workspaces) {
    const { data: existingDocs, error: docsErr } = await admin
      .from("documents")
      .select("id, file_name")
      .eq("workspace_id", ws.id)

    if (docsErr) {
      return Response.json({ error: docsErr.message }, { status: 500 })
    }

    const wsConfig = WORKSPACES.find((w) => w.name === ws.name)
    if (!wsConfig) continue

    for (const doc of wsConfig.documents) {
      const alreadyExists = existingDocs?.find((d) => d.file_name === doc.fileName)
      let documentId: string

      if (alreadyExists) {
        documentId = alreadyExists.id
      } else {
        const { data: docRow, error: docError } = await admin
          .from("documents")
          .insert({
            workspace_id: ws.id,
            file_name: doc.fileName,
            file_type: "pdf",
            page_count: doc.pageCount,
          })
          .select("id")
          .single()

        if (docError) {
          return Response.json({ error: docError.message }, { status: 500 })
        }
        documentId = docRow.id
      }

      // Seed chunks if missing for this document
      const { data: existingChunks } = await admin
        .from("document_chunks")
        .select("id")
        .eq("document_id", documentId)

      if ((existingChunks?.length ?? 0) > 0) continue

      const chunks = DOC_CHUNKS[doc.fileName] ?? []
      const chunkContents = chunks.map((c) => c.content)
      const embeddings = await embedTexts(chunkContents)

      for (let i = 0; i < chunks.length; i++) {
        await admin.from("document_chunks").insert({
          document_id: documentId,
          page_number: chunks[i].page,
          content: chunks[i].content,
          embedding: embeddings[i],
        })
      }
    }
  }

  // 5. Seed welcome chat history if no messages today
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Get workspace IDs for this user
  const { data: demoWorkspaces, error: wsListError } = await admin
    .from("workspaces")
    .select("id")
    .eq("user_id", userId)

  const demoWorkspaceIds = demoWorkspaces?.map((w) => w.id) ?? []
  const targetWorkspace = workspaces[0]?.id

  const { data: messagesToday } = await admin
    .from("messages")
    .select("id")
    .in("workspace_id", demoWorkspaceIds)
    .eq("role", "user")
    .gte("created_at", today.toISOString())

  const messageCount = messagesToday?.length ?? 0

  if (messageCount === 0 && targetWorkspace) {
    await admin.from("messages").insert([
      {
        workspace_id: targetWorkspace,
        role: "assistant",
        content: "Hi! I'm DocuMind Assistant. Ask me anything about your HR Policies.",
        citations: [{ documentId: "doc-policy", fileName: "Policy.pdf", pageNumber: 4, snippet: "Eligible employees may work remotely up to three days per week, subject to manager approval." }],
        suggested_questions: ["How do I submit a request?", "Are there any exceptions?", "Equipment allowance?"],
      },
    ])
  }

  // 6. Compute current usage for the response
  const { count: wsCount } = await admin
    .from("workspaces")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)

  const { count: msgCount } = await admin
    .from("messages")
    .select("*", { count: "exact", head: true })
    .in("workspace_id", demoWorkspaceIds)
    .eq("role", "user")
    .gte("created_at", today.toISOString())

  return Response.json({
    success: true,
    userId,
    workspaces,
    usage: {
      workspaces: wsCount ?? 0,
      workspacesLimit: MAX_WORKSPACES,
      messages: msgCount ?? 0,
      messagesLimit: MAX_MESSAGES_PER_DAY,
    },
  })
}
