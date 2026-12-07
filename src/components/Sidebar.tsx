"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronLeft, ChevronRight, LayoutDashboard, Link2, Moon, Plus, Sun, Upload, FileText, Trash2 } from "lucide-react"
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

interface Workspace {
  id: string
  name: string
  file: string
  page: number
}

interface SidebarProps {
  activeWorkspaceId: string
  onWorkspaceChange: (id: string) => void
  usage?: {
    workspaces: number
    workspacesLimit: number
    messages: number
    messagesLimit: number
  }
  onImport?: (payload: { type: "file"; file: File } | { type: "url"; url: string }) => Promise<void>
  onCreateWorkspace?: (name: string) => Promise<void>
  onDocumentSelect?: (docId: string) => void
  onDeleteDocument?: (docId: string) => Promise<void>
  userWorkspaces?: Array<{ id: string; name: string }>
  allDocuments?: Document[]
  className?: string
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
  className,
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
  const [mounted, setMounted] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const visibleDocuments = useMemo(() => {
    const seen = new Set<string>()
    const deduped: Document[] = []
    for (const doc of allDocuments) {
      const key = doc.file_name.trim().toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      deduped.push(doc)
    }
    return deduped
  }, [allDocuments])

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

  const handleSignOut = async () => {
    const supabase = createClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      setImportError(error.message)
      return
    }
    window.location.href = "/login"
  }

  return (
    <aside className={cn("flex h-[100dvh] flex-col border-r border-white/10 bg-[#161922] text-[#E4E4E7] w-[270px] shrink-0", className)}>
      <div className="flex h-14 items-center justify-between px-5 shrink-0 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ y: [-2, 2, -2], rotate: [0, 2, 0, -2, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="relative"
          >
            <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-blue-500/40 via-indigo-500/30 to-cyan-400/30 blur-md" />
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#1a2340] to-[#0f1524] text-[#60a5fa] ring-1 ring-white/15 shadow-[0_8px_20px_rgba(59,130,246,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
              {LOGO}
            </div>
          </motion.div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">DocuMind AI</div>
            <div className="text-[11px] text-[#94A3B8]">SaaS Workspace</div>
          </div>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          className="size-8 border-white/10 text-[#A1A1AA] hover:text-white hover:border-white/30 bg-white/[0.02] transition-all duration-300 hover:bg-white/[0.06]"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-2">
        <div className="mt-4">
          <Button
            variant="outline"
            className="w-full mb-6 px-4 py-2.5 text-sm font-medium border-white/10 text-[#E4E4E7] hover:bg-[#1a2030] hover:bg-white/5 hover:text-white flex items-center justify-center gap-2"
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
              <div className="h-1 w-2 rounded-full bg-[#3b82f6]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">Workspaces</span>
            </div>
            <button
              onClick={() => {
                setNewWorkspaceName("")
                setImportError("")
                setCreateWorkspaceOpen(true)
              }}
              className="p-1 rounded-md text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors"
              aria-label="Create workspace"
              title="New workspace"
            >
              <Plus size={14} />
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
                      ? "bg-[#dbeafe] text-[#0f172a] font-semibold shadow-sm"
                      : "text-[#A1A1AA] hover:bg-white/[0.05] rounded-xl px-3.5 py-2.5",
                  )}
                >
                  <LayoutDashboard size={17} />
                  {ws.name}
                </button>
              )
            })}
            {userWorkspaces.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <LayoutDashboard size={32} className="mb-2 opacity-40" />
                <div className="text-sm">No workspaces</div>
              </div>
            )}
          </div>

          {visibleDocuments.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="h-1 w-2 rounded-full bg-[#3b82f6]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">Documents</span>
                </div>
                <span className="text-[10px] text-[#64748B]">{visibleDocuments.length}</span>
              </div>
              <div className="max-h-[150px] overflow-y-auto pr-1 space-y-1">
                {visibleDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="group flex items-center gap-2 w-full px-3 py-2 text-sm rounded-lg border border-white/10 text-[#A1A1AA] hover:bg-white/[0.05] hover:text-white transition-colors"
                  >
                    <button
                      onClick={() => {
                        setSelectedDocumentId(doc.id)
                        onDocumentSelect?.(doc.id)
                      }}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      title={doc.file_name}
                    >
                      <FileText size={16} className="text-[#94A3B8] shrink-0" />
                      <span className="flex-1 min-w-0 truncate">{doc.file_name}</span>
                      {doc.status === "processing" && (
                        <span className="shrink-0 text-[10px] text-amber-300/90">Processing</span>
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
                      className="opacity-0 group-hover:opacity-100 text-[#64748B] hover:text-red-400 transition-opacity p-1 rounded-md hover:bg-red-500/10 disabled:opacity-50"
                      aria-label={`Delete ${doc.file_name}`}
                      title="Remove document"
                      disabled={deletingId === doc.id}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8">
            <Card className="rounded-xl bg-[#161b29] border border-white/[0.08] p-4">
              <div className="flex flex-col items-center justify-center gap-3">
                <div className="text-xs font-medium text-slate-300">Upload PDF or Website URL</div>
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
                    className="w-11 h-11 rounded-xl bg-[#3b82f6]/15 hover:bg-[#3b82f6]/25 border border-[#3b82f6]/40 text-[#60a5fa] flex items-center justify-center shadow-sm"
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

            <Card className="mt-5 rounded-xl bg-[#171c2b] border border-white/[0.08] p-4">
              <CardHeader>
                <CardTitle className="text-sm font-semibold text-[#E4E4E7]">Usage Limits</CardTitle>
                <CardDescription className="text-xs text-[#94A3B8]">Quotas reset on the 1st of every month</CardDescription>
              </CardHeader>
              <CardContent className="py-2">
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-[#A1A1AA]">Workspaces</span>
                      <span className="text-[#3b82f6] font-medium">
                        {usage?.workspaces ?? 2} / {usage?.workspacesLimit ?? 3}
                      </span>
                    </div>
                    <Progress
                      value={usage ? Math.round((usage.workspaces / usage.workspacesLimit) * 100) : 66}
                      className="h-1.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-[#A1A1AA]">Messages today</span>
                      <span className="text-[#3b82f6] font-medium">
                        {usage?.messages ?? 10} / {usage?.messagesLimit ?? 25}
                      </span>
                    </div>
                    <Progress
                      value={usage ? Math.round((usage.messages / usage.messagesLimit) * 100) : 40}
                      className="h-1.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="mt-8 pt-4 border-t border-white/10">
              <Button
                variant="destructive"
                onClick={handleSignOut}
                className="w-full text-xs"
              >
                <LogOut size={16} className="mr-2" /> Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      {mounted && createWorkspaceOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <button
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            aria-label="Close create workspace dialog"
            onClick={() => !creatingWorkspace && setCreateWorkspaceOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#121826] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-white">Create workspace</h2>
              <p className="mt-1 text-sm text-[#94A3B8]">Organize documents and chat by project, team, or client.</p>
            </div>
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#CBD5E1]">Workspace name</label>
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
                className="bg-[#0f1522] border-white/10 text-white placeholder:text-slate-500"
                autoFocus
                disabled={creatingWorkspace}
              />
              {importError && <p className="text-xs text-red-400">{importError}</p>}
            </div>
            <div className="mt-6 flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setCreateWorkspaceOpen(false)}
                disabled={creatingWorkspace}
                className="text-[#A1A1AA] hover:text-white"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void handleCreateWorkspace()}
                disabled={creatingWorkspace || !newWorkspaceName.trim()}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white"
              >
                {creatingWorkspace ? "Creating..." : "Create workspace"}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {mounted && urlDialogOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <button
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            aria-label="Close URL import dialog"
            onClick={() => !importing && setUrlDialogOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#121826] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-white">Import from URL</h2>
              <p className="mt-1 text-sm text-[#94A3B8]">Paste a website URL to ingest its content into this workspace.</p>
            </div>
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#CBD5E1]">Website URL</label>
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
                className="bg-[#0f1522] border-white/10 text-white placeholder:text-slate-500"
                autoFocus
                disabled={importing}
              />
              {importError && <p className="text-xs text-red-400">{importError}</p>}
            </div>
            <div className="mt-6 flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setUrlDialogOpen(false)}
                disabled={importing}
                className="text-[#A1A1AA] hover:text-white"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void handleUrlImport()}
                disabled={importing || !url.trim()}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white"
              >
                {importing ? "Importing..." : "Import URL"}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </aside>
  )
}
