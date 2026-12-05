import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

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

  // Verify workspace ownership
  const { data: workspace, error: wsError } = await admin
    .from("workspaces")
    .select("id")
    .eq("id", workspaceId)
    .eq("user_id", user.id)
    .single()

  if (wsError || !workspace) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }

  // Fetch documents for this workspace
  const { data: documents, error: docsError } = await admin
    .from("documents")
    .select("id, file_name, page_count, storage_path, status, created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })

  if (docsError) {
    return Response.json({ error: docsError.message }, { status: 500 })
  }

  // Fetch chunks for all documents in this workspace
  const docIds = documents?.map((d) => d.id) ?? []
  let chunks: any[] = []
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

  // Get signed URLs for documents that have storage_path
  const documentsWithUrl = await Promise.all(
    (documents ?? []).map(async (doc) => {
      let storageUrl: string | null = null
      if (doc.storage_path) {
        const { data: urlData, error: urlError } = await supabase.storage
          .from("documents")
          .createSignedUrl(doc.storage_path, 3600)
        if (!urlError && urlData?.signedUrl) {
          storageUrl = urlData.signedUrl
        }
      }
      return {
        ...doc,
        storage_url: storageUrl,
      }
    })
  )

  // Group chunks by document_id
  const chunksByDoc: Record<string, any[]> = {}
  for (const chunk of chunks) {
    if (!chunksByDoc[chunk.document_id]) {
      chunksByDoc[chunk.document_id] = []
    }
    chunksByDoc[chunk.document_id].push(chunk)
  }

  return Response.json({
    documents: documentsWithUrl,
    chunksByDoc,
  })
}
