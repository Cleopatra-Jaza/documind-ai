import { createServiceRoleClient } from "@/lib/supabase/admin"

interface AuditEvent {
  workspaceId: string
  userId?: string | null
  action: string
  targetType?: string | null
  targetId?: string | null
  metadata?: Record<string, unknown>
}

export type WorkspaceRole = "admin" | "editor" | "viewer"

interface WorkspaceAccess {
  hasAccess: boolean
  role: WorkspaceRole | null
  isOwner: boolean
}

export async function getWorkspaceAccess(
  admin: ReturnType<typeof createServiceRoleClient>,
  workspaceId: string,
  userId: string,
): Promise<WorkspaceAccess> {
  const { data: workspace, error: wsError } = await admin
    .from("workspaces")
    .select("id, user_id")
    .eq("id", workspaceId)
    .single()

  if (wsError || !workspace) {
    return { hasAccess: false, role: null, isOwner: false }
  }

  const isOwner = workspace.user_id === userId
  if (isOwner) {
    return { hasAccess: true, role: "admin", isOwner: true }
  }

  const { data: member, error: memberError } = await admin
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .single()

  if (memberError || !member) {
    return { hasAccess: false, role: null, isOwner: false }
  }

  const role = (member.role ?? "viewer") as WorkspaceRole
  return { hasAccess: true, role, isOwner: false }
}

export async function logAuditEvent(event: AuditEvent): Promise<void> {
  try {
    const admin = createServiceRoleClient()
    await admin.from("audit_logs").insert({
      workspace_id: event.workspaceId,
      user_id: event.userId ?? null,
      action: event.action,
      target_type: event.targetType ?? null,
      target_id: event.targetId ?? null,
      metadata: event.metadata ?? {},
    })
  } catch {
    // Audit logging must never break the primary request flow
  }
}

