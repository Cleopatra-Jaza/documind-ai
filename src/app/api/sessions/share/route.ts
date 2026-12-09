import { createServiceRoleClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { getWorkspaceAccess } from "@/lib/audit"
import crypto from "crypto"

export async function POST(req: Request) {
  const supabase = await createClient()
  const admin = createServiceRoleClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const sessionId = body.sessionId as string | undefined
  if (!sessionId) return Response.json({ error: "sessionId is required" }, { status: 400 })

  const { data: session } = await admin
    .from("chat_sessions")
    .select("id, workspace_id, share_token, is_public")
    .eq("id", sessionId)
    .single()
  if (!session) return Response.json({ error: "Session not found" }, { status: 404 })

  const access = await getWorkspaceAccess(admin, session.workspace_id, user.id)
  if (!access.hasAccess) return Response.json({ error: "Forbidden" }, { status: 403 })

  const shareToken = session.share_token || crypto.randomUUID().replace(/-/g, "")
  const { error } = await admin
    .from("chat_sessions")
    .update({ is_public: true, share_token: shareToken })
    .eq("id", sessionId)
  if (error) return Response.json({ error: error.message }, { status: 500 })

  const origin = new URL(req.url).origin
  return Response.json({ shareUrl: `${origin}/share/${shareToken}`, shareToken })
}