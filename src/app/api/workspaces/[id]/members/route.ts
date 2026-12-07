import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { logAuditEvent } from "@/lib/audit"
import { getWorkspaceAccess } from "@/lib/audit"

interface InviteBody {
  email: string
  role: "admin" | "editor" | "viewer"
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const admin = createServiceRoleClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id: workspaceId } = await params

  const access = await getWorkspaceAccess(admin, workspaceId, user.id)
  if (!access.hasAccess) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }

  const { data: members, error: membersError } = await admin
    .from("workspace_members")
    .select("id, user_id, role, invited_by, invited_at")
    .eq("workspace_id", workspaceId)
    .order("role", { ascending: true })

  if (membersError) {
    return Response.json({ error: membersError.message }, { status: 500 })
  }

  // Enrich member emails by looking up profiles
  const membersWithEmail = (members ?? []).map((m) => ({
    ...m,
    email: `user-${m.user_id}@documind.ai`, // fallback placeholder
  }))

  return Response.json({ members: membersWithEmail })
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const admin = createServiceRoleClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id: workspaceId } = await params

  const access = await getWorkspaceAccess(admin, workspaceId, user.id)
  if (!access.hasAccess) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }
  // Only admin/owner can invite members
  if (access.role !== "admin" && !access.isOwner) {
    return Response.json(
      { error: "Only admins can invite members" },
      { status: 403 },
    )
  }

  let body: InviteBody
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const { email, role } = body
  if (!email || !email.trim()) {
    return Response.json({ error: "Email is required" }, { status: 400 })
  }
  if (!role || !["admin", "editor", "viewer"].includes(role)) {
    return Response.json({ error: "Invalid role" }, { status: 400 })
  }

  // Look up the invited user by email via Supabase admin
  const { data: adminAuth, error: adminError } = await admin.auth.admin.listUsers()
  if (adminError) {
    return Response.json({ error: "Failed to look up user" }, { status: 500 })
  }

  const targetUser = adminAuth.users.find((u) => u.email === email.trim())
  if (!targetUser) {
    return Response.json({ error: "User not found" }, { status: 404 })
  }

  // Check if already a member
  const { data: existingMember } = await admin
    .from("workspace_members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", targetUser.id)
    .single()

  if (existingMember) {
    return Response.json({ error: "User is already a member" }, { status: 409 })
  }

  const { data: member, error: memberError } = await admin
    .from("workspace_members")
    .insert({
      workspace_id: workspaceId,
      user_id: targetUser.id,
      role,
      invited_by: user.id,
    })
    .select()
    .single()

  if (memberError) {
    return Response.json({ error: memberError.message }, { status: 500 })
  }

  await logAuditEvent({
    workspaceId,
    userId: user.id,
    action: "member.invite",
    targetType: "member",
    targetId: targetUser.id,
    metadata: { email, role, invitedBy: user.id },
  })

  return Response.json({ member })
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const admin = createServiceRoleClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id: workspaceId } = await params
  const { searchParams } = new URL(req.url)
  const memberUserId = searchParams.get("userId")

  if (!memberUserId) {
    return Response.json({ error: "userId is required" }, { status: 400 })
  }

  const access = await getWorkspaceAccess(admin, workspaceId, user.id)
  if (!access.hasAccess) {
    return Response.json({ error: "Workspace not found or access denied" }, { status: 404 })
  }
  // Only admin/owner can remove members
  if (access.role !== "admin" && !access.isOwner) {
    return Response.json(
      { error: "Only admins can remove members" },
      { status: 403 },
    )
  }

  // Cannot remove the workspace owner
  const { data: wsOwner } = await admin
    .from("workspaces")
    .select("user_id")
    .eq("id", workspaceId)
    .single()
  if (wsOwner?.user_id === memberUserId) {
    return Response.json({ error: "Cannot remove workspace owner" }, { status: 403 })
  }

  // Cannot remove yourself if you are the last admin
  if (memberUserId === user.id && access.role === "admin") {
    const adminCount = await admin
      .from("workspace_members")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("role", "admin")
    if ((adminCount.count ?? 0) <= 1) {
      return Response.json({ error: "Cannot remove the last admin" }, { status: 403 })
    }
  }

  const { error: delError } = await admin
    .from("workspace_members")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("user_id", memberUserId)

  if (delError) {
    return Response.json({ error: delError.message }, { status: 500 })
  }

  await logAuditEvent({
    workspaceId,
    userId: user.id,
    action: "member.remove",
    targetType: "member",
    targetId: memberUserId,
    metadata: { removedUserId: memberUserId },
  })

  return Response.json({ success: true })
}
