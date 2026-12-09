import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { getWorkspaceAccess } from "@/lib/audit"
import { logAuditEvent } from "@/lib/audit"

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

  // Verify workspace access
  const access = await getWorkspaceAccess(admin, workspaceId, user.id)
  if (!access.hasAccess) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }

  const { data: sessions, error } = await admin
    .from("chat_sessions")
    .select("id, workspace_id, user_id, title, created_at, updated_at")
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false })

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ sessions })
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

  const userId = user.id
  const { searchParams } = new URL(req.url)
  const sessionId = searchParams.get("sessionId")

  if (!sessionId) {
    return Response.json({ error: "sessionId is required" }, { status: 400 })
  }

  // Verify session exists and get workspace
  const { data: session, error: sessionError } = await admin
    .from("chat_sessions")
    .select("id, workspace_id, user_id")
    .eq("id", sessionId)
    .single()

  if (sessionError || !session) {
    return Response.json({ error: "Session not found" }, { status: 404 })
  }

  const workspaceId = session.workspace_id

  // Verify access
  const access = await getWorkspaceAccess(admin, workspaceId, userId)
  if (!access.hasAccess) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }

  // Delete messages first (foreign key cascade should handle this, but explicit is safer)
  await admin.from("messages").delete().eq("session_id", sessionId)

  const { error: delError } = await admin.from("chat_sessions").delete().eq("id", sessionId)

  if (delError) {
    return Response.json({ error: delError.message }, { status: 500 })
  }

  await logAuditEvent({
    workspaceId,
    userId,
    action: "member.remove", // Using existing action type; could add "session.delete"
    targetType: "session",
    targetId: sessionId,
    metadata: { sessionId },
  })

  return Response.json({ success: true })
}
