import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { semanticCache } from "@/lib/semantic-cache"
import { getWorkspaceAccess } from "@/lib/audit"
import { logAuditEvent } from "@/lib/audit"

interface ChunkRecord {
  id: string
  document_id: string
  page_number: number
  content: string
}

export async function GET(req: Request) {
  const supabase = await createClient()
  const admin = createServiceRoleClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const workspaceId = searchParams.get("workspaceId")

  if (!workspaceId) {
    return Response.json({ error: "workspaceId is required" }, { status: 400 })
  }

  // Verify workspace access (owner or member)
  const access = await getWorkspaceAccess(admin, workspaceId, user.id)
  if (!access.hasAccess) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }

  // Fetch documents for this workspace
    const { data: documents, error: docsError } = await admin
      .from("documents")
      .select("id, file_name, page_count, status, created_at, storage_path, storage_url")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })

  if (docsError) {
    return Response.json({ error: docsError.message }, { status: 500 })
  }

  // Fetch chunks for all documents in this workspace
  const docIds = documents?.map((d) => d.id) ?? []
  let chunks: ChunkRecord[] = []
  if (docIds.length > 0) {
    const { data: chunksData, error: chunksError } = await admin
      .from("document_chunks")
      .select("id, document_id, page_number, content")
      .in("document_id", docIds)
      .order("page_number", { ascending: true })

    if (!chunksError && chunksData) {
      chunks = chunksData
    }
  }

  // Group chunks by document_id
  const chunksByDoc: Record<string, ChunkRecord[]> = {}
  for (const chunk of chunks) {
    if (!chunksByDoc[chunk.document_id]) {
      chunksByDoc[chunk.document_id] = []
    }
    chunksByDoc[chunk.document_id].push(chunk)
  }

  return Response.json({
    documents,
    chunksByDoc,
  })
}

export async function DELETE(req: Request) {
  const supabase = await createClient()
  const admin = createServiceRoleClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const workspaceId = searchParams.get("workspaceId")
  const documentId = searchParams.get("documentId")

  if (!workspaceId || !documentId) {
    return Response.json({ error: "workspaceId and documentId are required" }, { status: 400 })
  }

  const { data: workspace, error: wsError } = await admin
    .from("workspaces")
    .select("id, user_id")
    .eq("id", workspaceId)
    .single()

  if (wsError || !workspace) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }

  const access = await getWorkspaceAccess(admin, workspaceId, user.id)
  if (!access.hasAccess) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }
  if (access.role !== "admin" && access.role !== "editor" && !access.isOwner) {
    return Response.json(
      { error: "Only admins and editors can delete documents" },
      { status: 403 },
    )
  }

  const { data: doc, error: docError } = await admin
    .from("documents")
    .select("id, storage_path")
    .eq("id", documentId)
    .eq("workspace_id", workspaceId)
    .single()

  if (docError || !doc) {
    return Response.json({ error: "Document not found" }, { status: 404 })
  }

  await admin.from("document_chunks").delete().eq("document_id", documentId)
  const { error: delError } = await admin
    .from("documents")
    .delete()
    .eq("id", documentId)
    .eq("workspace_id", workspaceId)

  if (delError) {
    return Response.json({ error: delError.message }, { status: 500 })
  }

  if (doc.storage_path) {
    await admin.storage.from("documents").remove([doc.storage_path]).catch(() => {})
  }

  await semanticCache.invalidateWorkspace(workspaceId)

  await logAuditEvent({
    workspaceId,
    userId: user.id,
    action: "document.delete",
    targetType: "document",
    targetId: documentId,
    metadata: { documentId },
  })

  return Response.json({ success: true })
}
