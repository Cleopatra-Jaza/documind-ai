import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

const MAX_WORKSPACES = 3
const MAX_MESSAGES_PER_DAY = 25

export async function GET() {
  const admin = createServiceRoleClient()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const userId = user.id
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Get user's workspace IDs for counting messages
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

  // Aggregate token usage across user workspaces
  const { data: usageLogs } = await admin
    .from("workspace_usage_logs")
    .select("prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd")
    .in("workspace_id", workspaceIds)

  const totalTokens = usageLogs?.reduce((sum, log) => sum + (log.total_tokens ?? 0), 0) ?? 0
  const totalCostUsd = usageLogs?.reduce((sum, log) => sum + (log.estimated_cost_usd ?? 0), 0) ?? 0

  const { count: wsCount } = await admin
    .from("workspaces")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)

  const { count: msgCount } = await admin
    .from("messages")
    .select("*", { count: "exact", head: true })
    .in("workspace_id", workspaceIds)
    .eq("role", "user")
    .gte("created_at", today.toISOString())

  const workspaces = wsCount ?? 0
  const messages = msgCount ?? 0

  return Response.json({
    workspaces,
    workspacesLimit: MAX_WORKSPACES,
    messages,
    messagesLimit: MAX_MESSAGES_PER_DAY,
    workspacesRemaining: Math.max(0, MAX_WORKSPACES - workspaces),
    messagesRemaining: Math.max(0, MAX_MESSAGES_PER_DAY - messages),
    totalTokens,
    totalCostUsd,
  })
}

export async function POST() {
  const admin = createServiceRoleClient()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const userId = user.id
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Enforce workspace creation limit
  const { count: wsCount } = await admin
    .from("workspaces")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)

  if ((wsCount ?? 0) >= MAX_WORKSPACES) {
    return Response.json(
      { error: "Workspace limit reached (max 3 per user)" },
      { status: 403 }
    )
  }

  return Response.json({ ok: true })
}

export async function checkMessageLimit(userId: string): Promise<{ allowed: boolean; remaining: number }> {
  const admin = createServiceRoleClient()
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Get user's workspace IDs for counting messages
  const { data: userWorkspaces, error: wsListError } = await admin
    .from("workspaces")
    .select("id")
    .eq("user_id", userId)

  if (wsListError) {
    return { allowed: false, remaining: 0 }
  }

  const workspaceIds = userWorkspaces?.map((w) => w.id) ?? []

  const { count: msgCount } = await admin
    .from("messages")
    .select("*", { count: "exact", head: true })
    .in("workspace_id", workspaceIds)
    .eq("role", "user")
    .gte("created_at", today.toISOString())

  const messages = msgCount ?? 0
  const remaining = Math.max(0, MAX_MESSAGES_PER_DAY - messages)

  return { allowed: messages < MAX_MESSAGES_PER_DAY, remaining }
}

export { MAX_WORKSPACES, MAX_MESSAGES_PER_DAY }
