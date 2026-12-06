"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, LayoutDashboard, Link, Moon, Plus, Sun, Upload, FileText } from "lucide-react"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  userWorkspaces?: Array<{ id: string; name: string }>
  className?: string
}

export function Sidebar({
  activeWorkspaceId,
  onWorkspaceChange,
  usage,
  onImport,
  onCreateWorkspace,
  userWorkspaces = [],
}: SidebarProps) {
  const [theme, setTheme] = useState<"dark" | "light">("dark")
  const [urlDialogOpen, setUrlDialogOpen] = useState(false)
  const [url, setUrl] = useState("")
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState("")
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false)
  const [newWorkspaceName, setNewWorkspaceName] = useState("")
  const [creatingWorkspace, setCreatingWorkspace] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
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
    <aside className="flex h-[100dvh] flex-col border-r border-white/10 bg-[#161922] text-[#E4E4E7] w-[270px] shrink-0">
      <div className="flex h-12 items-center justify-between px-5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f1117] text-[#3b82f6]">
            {LOGO}
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">DocuMind AI</div>
            <div className="text-xs text-[#94A3B8]">SaaS Workspace</div>
          </div>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          className="size-8 border-white/10 text-[#A1A1AA] hover:text-white hover:border-white/30"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-2">
        <Button
          variant="outline"
          className="w-full mb-6 px-4 py-2.5 text-sm font-medium border-white/10 text-[#E4E4E7] hover:bg-[#1a2030] hover:bg-white/5 hover:text-white flex items-center justify-center gap-2"
          onClick={() => {
            setNewWorkspaceName("")
            setCreateWorkspaceOpen(true)
          }}
        >
          <Plus size={16} className="mr-2" /> + New Workspace
        </Button>

        <div className="flex items-center gap-2 mb-3">
          <div className="h-1 w-2 rounded-full bg-[#3b82f6]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">Workspaces</span>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              setNewWorkspaceName("")
              setCreateWorkspaceOpen(true)
            }}
            className="size-6 p-0 text-[#94A3B8] hover:text-white ml-auto"
          >
            <Plus size={14} />
          </Button>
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
            <div className="flex items-center gap-3 w-full px-3.5 py-2.5 text-sm rounded-lg text-[#A1A1AA]">
              <LayoutDashboard size={17} />
              No workspaces
            </div>
          )}
        </div>

        <div className="mt-8">
          <Card className="rounded-xl bg-[#171c2b] border border-white/[0.08] p-4">
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="flex flex-col items-center justify-center gap-2">
                <Upload size={22} className="text-red-400 bg-red-500/15 border border-red-500/30 rounded-lg p-2" />
                <div className="text-xs font-medium text-[#E4E4E7]">{importing ? "Ingesting…" : "Upload PDF"}</div>
              </div>
              <div className="flex flex-col items-center justify-center gap-2 mt-2">
                <Link size={22} className="text-blue-400 bg-blue-500/15 border border-blue-500/30 rounded-lg p-2" />
                <div className="text-sm font-medium text-[#E4E4E7]">Enter Website URL</div>
              </div>
            </div>
          </Card>

          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.docx,.txt"
            className="hidden"
            onChange={handleFile}
          />

          <Card className="rounded-xl bg-[#171c2b] border border-white/[0.08] p-4">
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
    </aside>
  )
}
