import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

const MAX_WORKSPACES = 3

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

  let body: { name: string }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const { name } = body
  if (!name || !name.trim()) {
    return Response.json({ error: "Workspace name is required" }, { status: 400 })
  }

  // Enforce workspace limit (max 3 per user)
  const { count: wsCount } = await admin
    .from("workspaces")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)

  if ((wsCount ?? 0) >= MAX_WORKSPACES) {
    return Response.json(
      { error: "Workspace limit reached (max 3 per user)" },
      { status: 403 }
    )
  }

  // Create the workspace
  const { data: workspace, error: wsError } = await admin
    .from("workspaces")
    .insert({ user_id: user.id, name: name.trim() })
    .select()
    .single()

  if (wsError) {
    return Response.json({ error: wsError.message }, { status: 500 })
  }

  // Add creator as admin member
  await admin.from("workspace_members").insert({
    workspace_id: workspace.id,
    user_id: user.id,
    role: "admin",
  })

  return Response.json({ workspace })
}
