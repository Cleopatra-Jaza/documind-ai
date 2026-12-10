"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { createPortal } from "react-dom"
import { LayoutDashboard, Link2, Moon, Plus, Sun, FileText, Trash2, Users } from "lucide-react"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { LogOut } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { AnalyticsModal } from "@/components/AnalyticsModal"
import { createClient } from "@/lib/supabase/client"

const LOGO = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="13" height="14" rx="2" ry="2" />
    <path d="M18 3v4" />
    <path d="M7 10h6" />
    <path d="M7 13h4" />
    <path d="M17 15l2 2" />
  </svg>
)

interface Document {
  id: string
  file_name: string
  page_count: number
  storage_path: string | null
  status: string
  storage_url: string | null
}

function formatDate(isoString: string | null | undefined): string {
  if (!isoString) return "—"
  try {
    return new Date(isoString).toLocaleDateString()
  } catch {
    return "—"
  }
}

interface SidebarProps {
  activeWorkspaceId: string
  onWorkspaceChange: (id: string) => void
  usage?: {
    workspaces: number
    workspacesLimit: number
    messages: number
    messagesLimit: number
    totalTokens: number
    totalCostUsd: number
  }
  onImport?: (payload: { type: "file"; file: File } | { type: "url"; url: string }) => Promise<void>
  onCreateWorkspace?: (name: string) => Promise<void>
  onDocumentSelect?: (docId: string) => void
  onDeleteDocument?: (docId: string) => Promise<void>
  userWorkspaces?: Array<{ id: string; name: string }>
  allDocuments?: Document[]
  className?: string
  chatSessions?: Array<{ id: string; title: string; created_at: string; updated_at: string }>
  activeSessionId?: string | null
  onNewChat?: () => void
  onSessionSelect?: (sessionId: string) => void
  compareDocIds?: string[]
  onCompareDocIdsChange?: (ids: string[]) => void
  onClose?: () => void
}
export function Sidebar({
  activeWorkspaceId,
  onWorkspaceChange,
  usage,
  onImport,
  onCreateWorkspace,
  onDocumentSelect,
  onDeleteDocument,
  userWorkspaces = [],
  allDocuments = [],
  chatSessions = [],
  activeSessionId = null,
  onNewChat,
  onSessionSelect,
  compareDocIds = [],
  onCompareDocIdsChange,
  className,
  onClose,
}: SidebarProps) {
  const [theme, setTheme] = useState<"dark" | "light">("dark")
  const [urlDialogOpen, setUrlDialogOpen] = useState(false)
  const [url, setUrl] = useState("")
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState("")
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false)
  const [newWorkspaceName, setNewWorkspaceName] = useState("")
  const [creatingWorkspace, setCreatingWorkspace] = useState(false)
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const [docPatches, setDocPatches] = useState<Record<string, Partial<Document>>>({})

  // Team & Audit modal state
  const [teamAuditOpen, setTeamAuditOpen] = useState(false)
  const [analyticsOpen, setAnalyticsOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviteRole, setInviteRole] = useState<"admin" | "editor" | "viewer">("viewer")
  const [members, setMembers] = useState<Array<{ id: string; user_id: string; role: string; invited_by: string | null; invited_at: string }>>([])
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; action: string; target_type: string | null; target_id: string | null; metadata: Record<string, unknown>; created_at: string; user_id: string | null }>>([])
  const [teamLoading, setTeamLoading] = useState(false)

  const documentsWithPatches = useMemo(() => {
    return allDocuments.map((d) => ({
      ...d,
      ...docPatches[d.id],
    }))
  }, [allDocuments, docPatches])

  const visibleDocuments = useMemo(() => {
    const seen = new Set<string>()
    const deduped: Document[] = []
    for (const doc of documentsWithPatches) {
      const key = doc.file_name.trim().toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      deduped.push(doc)
    }
    return deduped
  }, [documentsWithPatches])

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.dataset.theme = theme
    window.dispatchEvent(new CustomEvent("documind:theme", { detail: theme }))
  }, [theme])

  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), [])

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    e.target.value = ""
    if (!selectedFile) return
    if (!onImport) return
    setImporting(true)
    setImportError("")
    try {
      await onImport({ type: "file", file: selectedFile })
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setImporting(false)
    }
  }

  const handleUrlImport = async () => {
    if (!url.trim() || !onImport) return
    setImporting(true)
    setImportError("")
    try {
      await onImport({ type: "url", url: url.trim() })
      setUrl("")
      setUrlDialogOpen(false)
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed")
    } finally {
      setImporting(false)
    }
  }

  const handleCreateWorkspace = async () => {
    if (!newWorkspaceName.trim() || !onCreateWorkspace || creatingWorkspace) return
    setCreatingWorkspace(true)
    setImportError("")
    try {
      await onCreateWorkspace(newWorkspaceName.trim())
      setNewWorkspaceName("")
      setCreateWorkspaceOpen(false)
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to create workspace")
    } finally {
      setCreatingWorkspace(false)
    }
  }

  const handleDeleteDocument = async (docId: string) => {
    if (!onDeleteDocument || deletingId) return
    setDeletingId(docId)
    try {
      await onDeleteDocument(docId)
      if (selectedDocumentId === docId) setSelectedDocumentId(null)
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to delete document")
    } finally {
      setDeletingId(null)
    }
  }

  const fetchTeamData = useCallback(async () => {
    if (!activeWorkspaceId) return
    setTeamLoading(true)
    try {
      const [membersRes, logsRes] = await Promise.all([
        fetch(`/api/workspaces/${activeWorkspaceId}/members`),
        fetch(`/api/workspaces/${activeWorkspaceId}/members?logs=1`),
      ])
      if (membersRes.ok) {
        const data = await membersRes.json()
        setMembers(data.members ?? [])
      }
      if (logsRes.ok) {
        const data = await logsRes.json()
        setAuditLogs(data.logs ?? [])
      }
    } catch {
      // ignore fetch errors for team data
    } finally {
      setTeamLoading(false)
    }
  }, [activeWorkspaceId])

  // Supabase Realtime subscription for document status changes.
  useEffect(() => {
    if (!activeWorkspaceId) return

    const supabase = createClient()
    const channel = supabase
      .channel(`documents:${activeWorkspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "documents",
          filter: `workspace_id=eq.${activeWorkspaceId}`,
        },
        (payload) => {
          const doc = payload.new as Document
          setDocPatches((prev) => ({
            ...prev,
            [doc.id]: { status: doc.status, page_count: doc.page_count },
          }))
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "documents",
          filter: `workspace_id=eq.${activeWorkspaceId}`,
        },
        (payload) => {
          const doc = payload.new as Document
          setDocPatches((prev) => ({
            ...prev,
            [doc.id]: { status: doc.status, page_count: doc.page_count },
          }))
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeWorkspaceId])

  const handleInviteMember = async () => {
    if (!inviteEmail.trim() || !activeWorkspaceId) return
    setTeamLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspaceId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setImportError(err.error || "Failed to invite member")
        return
      }
      setInviteEmail("")
      setInviteRole("viewer")
      await fetchTeamData()
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to invite member")
    } finally {
      setTeamLoading(false)
    }
  }

  const handleRemoveMember = async (userId: string) => {
    if (!activeWorkspaceId) return
    setTeamLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspaceId}/members?userId=${encodeURIComponent(userId)}`, {
        method: "DELETE",
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setImportError(err.error || "Failed to remove member")
        return
      }
      await fetchTeamData()
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to remove member")
    } finally {
      setTeamLoading(false)
    }
  }

  const handleSignOut = async () => {
    const supabase = createClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      setImportError(error.message)
      return
    }
    router.push("/login")
  }

  return (
    <aside className={cn("flex h-[100dvh] flex-col border-r border-purple-200/20 bg-[#1A0E33]/75 text-[#E4E4E7] w-[270px] shrink-0", className, theme === "light" ? "bg-white/85 border-purple-200/40 text-[#1f2937]" : "")}>
      <div className="flex h-14 items-center justify-between px-5 shrink-0 border-b border-purple-200/30 dark:border-white/10">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ y: [-2, 2, -2], rotate: [0, 2, 0, -2, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="relative"
          >
            <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-purple-600/40 via-violet-500/30 to-amber-400/30 blur-md" />
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600/20 to-purple-800/40 text-purple-500 ring-1 ring-purple-200/40 shadow-[0_8px_20px_rgba(168,85,247,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
              {LOGO}
            </div>
          </motion.div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-purple-950 dark:text-white">DocuMind AI</div>
            <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">SaaS Workspace</div>
          </div>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          className="size-8 border-purple-200/40 text-purple-950 dark:text-purple-200 hover:text-purple-600 hover:border-purple-300 bg-white/20 dark:bg-white/[0.02] transition-all duration-300 hover:bg-purple-50 dark:hover:bg-white/[0.06]"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-2">
        <div className="mt-4">
          <Button
            variant="outline"
            className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-400/20 disabled:bg-amber-400/40 disabled:text-amber-100 disabled:border disabled:border-amber-400/60 transition cursor-pointer"
            onClick={() => {
              setNewWorkspaceName("")
              setImportError("")
              setCreateWorkspaceOpen(true)
            }}
          >
            <Plus size={16} />
            New Workspace
          </Button>

          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <div className="h-1 w-2 rounded-full bg-purple-600" />
              <span className="text-xs font-semibold uppercase tracking-wider text-purple-900 dark:text-purple-200/70">Workspaces</span>
            </div>
            <button
              onClick={() => {
                setNewWorkspaceName("")
                setImportError("")
                setCreateWorkspaceOpen(true)
              }}
              className="p-1 rounded-md text-purple-900 dark:text-[#94A3B8] hover:text-purple-600 hover:bg-purple-50/50 dark:hover:bg-white/5 transition-colors"
              aria-label="Create workspace"
              title="New workspace"
            >
              <Plus size={14} className="text-purple-900 dark:text-purple-300" />
            </button>
            <button
              onClick={async () => {
                await fetchTeamData()
                setTeamAuditOpen(true)
              }}
              className="p-1 rounded-md text-purple-900 dark:text-[#94A3B8] hover:text-purple-600 hover:bg-purple-50/50 dark:hover:bg-white/5 transition-colors"
              aria-label="Team & Audit"
              title="Team & Audit"
            >
              <Users size={14} className="text-purple-900 dark:text-purple-300" />
            </button>
          </div>
          <div className="space-y-1">
            {userWorkspaces.map((ws) => {
              const active = ws.id === activeWorkspaceId
              return (
                <button
                  key={ws.id}
                  onClick={() => onWorkspaceChange(ws.id)}
                  className={cn(
                    "flex items-center gap-3 w-full px-3.5 py-2.5 text-sm rounded-lg transition-all",
                     active
                       ? "bg-amber-400 text-slate-950 font-semibold shadow-sm border-l-2 border-amber-500"
                       : "text-slate-600 hover:bg-purple-50 hover:border-purple-200 border-transparent px-3.5 py-2.5 dark:text-slate-300 dark:hover:bg-white/5",
                  )}
                >
                  <LayoutDashboard size={17} className={active ? "text-purple-700" : "text-slate-400"} />
                  <span className={cn("text-sm", active ? "text-purple-900 font-semibold" : "text-slate-600 dark:text-slate-400")}>{ws.name}</span>
                </button>
              )
            })}
            {userWorkspaces.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-600 dark:text-slate-400">
                <LayoutDashboard size={32} className="mb-2 opacity-40" />
                <div className="text-sm">No workspaces</div>
              </div>
            )}
          </div>

          {chatSessions.length >= 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="h-1 w-2 rounded-full bg-purple-600" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-purple-900 dark:text-purple-200/70">Chat History</span>
                </div>
                <button
                  onClick={() => onNewChat?.()}
                  className="p-1 rounded-md text-purple-900 dark:text-[#94A3B8] hover:text-purple-600 hover:bg-purple-50/50 dark:hover:bg-white/5 transition-colors"
                  aria-label="New chat"
                  title="New chat"
                >
                  <Plus size={14} className="text-purple-900 dark:text-purple-300" />
                </button>
              </div>
              <div className="max-h-[150px] overflow-y-auto pr-1 space-y-1">
                {chatSessions.length === 0 && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 px-2 py-1">No chats yet</div>
                )}
                {chatSessions.map((s) => {
                  const active = s.id === activeSessionId
                  return (
                    <button
                      key={s.id}
                      onClick={() => onSessionSelect?.(s.id)}
                      className={cn(
                        "flex items-center gap-2 w-full px-3 py-2 text-sm rounded-lg transition-all",
                        active
                          ? "bg-purple-600/20 text-purple-900 font-semibold shadow-sm border-l-2 border-purple-600"
                          : "text-slate-600 hover:bg-purple-50 hover:border-purple-200 border-transparent dark:text-slate-300 dark:hover:bg-white/5",
                      )}
                    >
                      <span className="flex-1 min-w-0 truncate text-left">{s.title || "New chat"}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {visibleDocuments.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="h-1 w-2 rounded-full bg-purple-600" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-purple-900 dark:text-purple-200/70">Documents</span>
                  <button
                    onClick={() => onCompareDocIdsChange?.(compareDocIds.length ? [] : visibleDocuments.slice(0, 2).map((d) => d.id))}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40"
                    title="Compare docs"
                    type="button"
                  >
                    Compare
                  </button>
                </div>
                <span className="text-[10px] text-slate-600 dark:text-purple-200/70">{visibleDocuments.length}</span>
              </div>
              <div className="max-h-[150px] overflow-y-auto pr-1 space-y-1">
                {visibleDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="group flex items-center gap-2 w-full px-3 py-2 text-sm rounded-lg border border-purple-200/20 text-slate-600 dark:text-purple-200/70 hover:bg-purple-50 dark:hover:bg-white/[0.05] hover:text-purple-600 dark:hover:text-white transition-colors"
                  >
                    {compareDocIds.length > 0 && (
                      <input
                        type="checkbox"
                        checked={compareDocIds.includes(doc.id)}
                        onChange={(e) => {
                          const next = e.target.checked ? [...compareDocIds, doc.id] : compareDocIds.filter((id) => id !== doc.id)
                          onCompareDocIdsChange?.(next)
                        }}
                        className="accent-amber-400"
                        aria-label={`Compare ${doc.file_name}`}
                      />
                    )}
                    <button
                      onClick={() => {
                        setSelectedDocumentId(doc.id)
                        onDocumentSelect?.(doc.id)
                      }}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      title={doc.file_name}
                    >
                      <FileText size={16} className="text-slate-600 dark:text-purple-200/70 shrink-0" />
                      <span className="flex-1 min-w-0 truncate">{doc.file_name}</span>
                      {doc.status === "processing" && (
                        <span className="shrink-0 text-[10px] text-amber-500 dark:text-amber-400">Processing</span>
                      )}
                      {doc.status === "error" && (
                        <span className="shrink-0 text-[10px] text-red-400">Error</span>
                      )}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleDeleteDocument(doc.id)
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 dark:text-purple-200/70 hover:text-red-400 transition-opacity p-1 rounded-md hover:bg-red-500/10 disabled:opacity-50"
                      aria-label={`Delete ${doc.file_name}`}
                      title="Remove document"
                      disabled={deletingId === doc.id}
                    >
                      <Trash2 size={14} className="text-slate-600 dark:text-purple-200/70" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8">
            <Card className="rounded-xl bg-white/50 border-purple-200/20 p-4 dark:bg-[#1A0E33]/75 dark:border-purple-500/20">
              <div className="flex flex-col items-center justify-center gap-3">
                <div className="text-xs font-medium text-purple-900 dark:text-slate-300">Upload PDF or Website URL</div>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={() => {
                      setImportError("")
                      fileInput.current?.click()
                    }}
                    className="w-11 h-11 rounded-xl bg-[#ef4444]/15 hover:bg-[#ef4444]/25 border border-[#ef4444]/40 text-[#f87171] flex items-center justify-center shadow-sm"
                    aria-label="Upload PDF"
                  >
                    <FileText size={20} />
                  </button>
                  <button
                    onClick={() => {
                      setImportError("")
                      setUrl("")
                      setUrlDialogOpen(true)
                    }}
                    className="w-11 h-11 rounded-xl bg-purple-600/15 hover:bg-purple-600/25 border border-purple-600/40 text-[#a855f7] dark:text-purple-500 flex items-center justify-center shadow-sm"
                    aria-label="Website URL"
                  >
                    <Link2 size={20} />
                  </button>
                </div>
              </div>
            </Card>

            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv,.json"
              className="hidden"
              onChange={handleFile}
            />

            <Card className="mt-5 rounded-xl bg-white/80 dark:bg-[#1A0E33]/75 border-purple-200/20 dark:border-purple-500/20 p-4">
              <CardHeader>
                <CardTitle className="text-sm font-semibold text-purple-900 dark:text-slate-300">Usage Limits</CardTitle>
                <CardDescription className="text-xs text-slate-600 dark:text-slate-400">Quotas reset on the 1st of every month</CardDescription>
              </CardHeader>
              <CardContent className="py-2">
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-600 dark:text-slate-400">Workspaces</span>
                      <span className="text-purple-700 dark:text-purple-400 font-medium">
                        {usage?.workspaces ?? 2} / {usage?.workspacesLimit ?? 3}
                      </span>
                    </div>
                    <Progress
                      value={usage ? Math.round((usage.workspaces / usage.workspacesLimit) * 100) : 66}
                      className="h-1.5 bg-gradient-to-r from-purple-600 to-violet-700 rounded-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-600 dark:text-slate-400">Messages today</span>
                      <span className="text-purple-700 dark:text-purple-400 font-medium">
                        {usage?.messages ?? 10} / {usage?.messagesLimit ?? 25}
                      </span>
                    </div>
                    <Progress
                      value={usage ? Math.round((usage.messages / usage.messagesLimit) * 100) : 40}
                      className="h-1.5 bg-gradient-to-r from-purple-600 to-violet-700 rounded-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-600 dark:text-slate-400">Tokens / Cost</span>
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        {usage?.totalTokens ?? 0} / ${usage?.totalCostUsd ?? 0}
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, Math.round(((usage?.totalTokens ?? 0) / 100000) * 100))}
                      className="h-1.5 bg-gradient-to-r from-amber-400 to-yellow-400 rounded-full"
                    />
                  </div>
                </div>
                <button
                  onClick={() => {
                    onClose?.()
                    setAnalyticsOpen(true)
                  }}
                  className="mt-4 w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs"
                  type="button"
                >
                  Analytics &amp; Evals
                </button>
              </CardContent>
            </Card>

            <div className="mt-8 pt-4 border-t border-purple-200/30 dark:border-white/10">
              <Button
                variant="destructive"
                onClick={handleSignOut}
                className="w-full text-xs text-purple-900 dark:text-red-400"
              >
                <LogOut size={16} className="mr-2" /> Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      {createWorkspaceOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <button
            className="absolute inset-0 bg-black/60 dark:bg-white/20 backdrop-blur-sm"
            aria-label="Close create workspace dialog"
            onClick={() => !creatingWorkspace && setCreateWorkspaceOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-purple-200/20 bg-white/80 dark:bg-[#1A0E33]/75 dark:border-purple-500/20 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.3)]">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-purple-900 dark:text-white">Create workspace</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Organize documents and chat by project, team, or client.</p>
            </div>
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Workspace name</label>
              <Input
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    void handleCreateWorkspace()
                  }
                }}
                placeholder="e.g. HR Policies"
                className="bg-white border-purple-200 text-slate-900 placeholder:text-slate-400 dark:bg-[#1A0E33] dark:border-purple-500/20 dark:text-white"
                autoFocus
                disabled={creatingWorkspace}
              />
              {importError && <p className="text-xs text-red-500 dark:text-red-400">{importError}</p>}
            </div>
            <div className="mt-6 flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setCreateWorkspaceOpen(false)}
                disabled={creatingWorkspace}
                className="text-slate-600 dark:text-slate-300 hover:text-red-400"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void handleCreateWorkspace()}
                disabled={creatingWorkspace || !newWorkspaceName.trim()}
                className="bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 text-white"
              >
                {creatingWorkspace ? "Creating..." : "Create workspace"}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {urlDialogOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <button
            className="absolute inset-0 bg-black/60 dark:bg-white/20 backdrop-blur-sm"
            aria-label="Close URL import dialog"
            onClick={() => !importing && setUrlDialogOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-purple-200/20 bg-white/80 dark:bg-[#1A0E33]/75 dark:border-purple-500/20 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.3)]">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-purple-900 dark:text-white">Import from URL</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Paste a website URL to ingest its content into this workspace.</p>
            </div>
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Website URL</label>
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    void handleUrlImport()
                  }
                }}
                placeholder="https://example.com/docs"
                className="bg-white border-purple-200 text-slate-900 placeholder:text-slate-400 dark:bg-[#1A0E33] dark:border-purple-500/20 dark:text-white"
                autoFocus
                disabled={importing}
              />
              {importError && <p className="text-xs text-red-500 dark:text-red-400">{importError}</p>}
            </div>
            <div className="mt-6 flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setUrlDialogOpen(false)}
                disabled={importing}
                className="text-slate-600 dark:text-slate-300 hover:text-red-400"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void handleUrlImport()}
                disabled={importing || !url.trim()}
                className="bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 text-white"
              >
                {importing ? "Importing..." : "Import URL"}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {teamAuditOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <button
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            aria-label="Close team & audit dialog"
            onClick={() => !teamLoading && setTeamAuditOpen(false)}
          />
          <div className="relative w-full max-w-3xl rounded-2xl border border-white/10 bg-[#121826] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Users size={18} className="text-[#3b82f6]" />
                  Team &amp; Audit
                </h2>
                <p className="mt-1 text-sm text-[#94A3B8]">Manage workspace members and review audit logs.</p>
              </div>
              <button
                onClick={() => !teamLoading && setTeamAuditOpen(false)}
                className="text-[#A1A1AA] hover:text-white"
                aria-label="Close team & audit dialog"
              >
                <span className="sr-only">Close</span>
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="space-y-5">
              {/* Invite member card */}
              <Card className="rounded-xl bg-[#161b29] border border-white/[0.08] p-4">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold text-[#E4E4E7]">Invite teammate</CardTitle>
                  <CardDescription className="text-xs text-[#94A3B8]">Invite by email and assign a role.</CardDescription>
                </CardHeader>
                <CardContent className="py-2">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Input
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="teammate@company.com"
                        className="flex-1 bg-[#0f1522] border-white/10 text-white placeholder:text-slate-500"
                        disabled={teamLoading}
                      />
                      <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as "admin" | "editor" | "viewer")}
                        className="bg-[#0f1522] border-white/10 text-white text-sm px-2 py-1.5 rounded-lg"
                        disabled={teamLoading}
                      >
                        <option value="viewer">Viewer</option>
                        <option value="editor">Editor</option>
                        <option value="admin">Admin</option>
                      </select>
                      <Button
                        onClick={handleInviteMember}
                        disabled={teamLoading || !inviteEmail.trim()}
                        className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-3 text-xs"
                      >
                        Invite
                      </Button>
                    </div>
                    {importError && <p className="text-xs text-red-400">{importError}</p>}
                  </div>
                </CardContent>
              </Card>

              {/* Members list */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">Members ({members.length})</h3>
                  {teamLoading && <span className="text-xs text-[#94A3B8]">Loading...</span>}
                </div>
                <div className="space-y-1.5">
                  {members.length === 0 ? (
                    <div className="text-center py-4 text-xs text-[#94A3B8]">No members found</div>
                  ) : (
                    members.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg border border-white/10 bg-white/[0.02]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600/20 text-blue-400 text-xs font-bold shrink-0">
                            {m.user_id.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm text-[#E4E4E7] truncate">{m.user_id}</div>
                            <div className="text-[10px] text-[#64748B]">Invited {formatDate(m.invited_at)}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-semibold rounded-full px-1.5 py-0.5 ${
                            m.role === "admin" ? "bg-purple-600/20 text-purple-400" :
                            m.role === "editor" ? "bg-blue-600/20 text-blue-400" :
                            "bg-slate-600/20 text-slate-400"
                          }`}>
                            {m.role}
                          </span>
                          {m.role !== "owner" && (
                    <button
                              onClick={() => handleRemoveMember(m.user_id)}
                              disabled={teamLoading || deletingId === m.user_id}
                              className="text-[#64748B] hover:text-red-400 p-1.5"
                              aria-label={`Remove ${m.user_id}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Audit logs */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">Recent audit activity</h3>
                  <span className="text-xs text-[#94A3B8]">{auditLogs.length} events</span>
                </div>
                <div className="space-y-1">
                  {auditLogs.length === 0 ? (
                    <div className="text-center py-4 text-xs text-[#94A3B8]">No audit events</div>
                  ) : (
                    auditLogs.slice(0, 10).map((log) => (
                      <div key={log.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-white/5 bg-white/[0.02]">
                        <div className="flex items-center gap-3">
                          <div className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold shrink-0 ${
                            log.action.includes("invite") ? "bg-green-600/20 text-green-400" :
                            log.action.includes("delete") || log.action.includes("remove") ? "bg-red-600/20 text-red-400" :
                            "bg-blue-600/20 text-blue-400"
                          }`}>
                            {log.action.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs text-[#E4E4E7]">{log.action}</div>
                            <div className="text-[10px] text-[#64748B]">{new Date(log.created_at).toLocaleString()}</div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      <AnalyticsModal open={analyticsOpen} onClose={() => setAnalyticsOpen(false)} workspaceId={activeWorkspaceId} />
    </aside>
  )
}
