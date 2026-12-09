import { createServiceRoleClient } from "@/lib/supabase/admin"
import { notFound } from "next/navigation"
import Link from "next/link"

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = createServiceRoleClient()
  const { data: session } = await admin
    .from("chat_sessions")
    .select("id, title, workspace_id, is_public, share_token")
    .eq("share_token", token)
    .eq("is_public", true)
    .single()

  if (!session) return notFound()

  const { data: workspace } = await admin.from("workspaces").select("name").eq("id", session.workspace_id).single()
  const { data: messages } = await admin
    .from("messages")
    .select("id, role, content, created_at")
    .eq("session_id", session.id)
    .order("created_at", { ascending: true })

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-[#0E0620] text-white px-6 py-10">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <div className="text-xs text-amber-300 mb-1">Shared DocuMind Chat</div>
            <h1 className="text-2xl font-bold">{workspace?.name ?? "Workspace"} · {session.title}</h1>
          </div>
          <Link href="/login" className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold px-4 py-2 rounded-lg">Try DocuMind AI Live Demo</Link>
        </div>
        <div className="space-y-4">
          {(messages ?? []).map((m) => (
            <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div className={m.role === "user"
                ? "max-w-[80%] rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 px-4 py-3"
                : "max-w-[85%] rounded-2xl bg-[#1E1136]/90 border border-purple-500/30 text-purple-50 px-4 py-3"}>
                <div className="text-sm whitespace-pre-wrap">{m.content}</div>
              </div>
            </div>
          ))}
          {(!messages || messages.length === 0) && <div className="text-slate-400">No messages in this shared chat.</div>}
        </div>
      </div>
    </div>
  )
}