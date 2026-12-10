"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import dynamic from "next/dynamic"
import { ChatPanel, type ChatMessage } from "@/components/ChatPanel"
import { Sidebar } from "@/components/Sidebar"
import { Toaster } from "@/components/ui/sonner"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { Menu, X } from "lucide-react"

const DocumentViewer = dynamic(
  () =>
    import("@/components/DocumentViewer").then((mod) => mod.DocumentViewer),
  { ssr: false, loading: () => <div className="flex-1 items-center justify-center bg-[#0f1117]" /> },
)

type ProcessingStep = "uploading" | "reading" | "processing" | "ready"

interface Document {
  id: string
  file_name: string
  page_count: number
  storage_path: string | null
  status: string
  storage_url: string | null
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "msg-1",
    role: "assistant",
    text: "I've analyzed Policy.pdf and can answer questions about your HR policies. Try asking about remote work, leave entitlements, or conduct guidelines.",
    suggestions: ["How do I submit a request?", "Are there any exceptions?", "Equipment allowance?"],
  },
  {
    id: "msg-2",
    role: "user",
    text: "Can I work remotely from another country under the HR remote work policy?",
  },
  {
    id: "msg-3",
    role: "assistant",
    text:
      "Under the Remote Work Policy (Policy.pdf, Page 4), eligible employees may work remotely up to three days per week after a 90-day onboarding period. International arrangements are not covered by the standard policy and require case-by-case approval from your department head and People Ops.",
    citations: [
      {
        fileName: "Policy.pdf",
        pageNumber: 4,
        documentId: "doc-policy",
        snippet:
          "Eligible employees may work remotely up to three days per week, subject to manager approval.",
      },
    ],
    suggestions: ["How do I submit a request?", "Are there any exceptions?", "Equipment allowance?"],
  },
]

export function DashboardClient() {
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null)
  const [userWorkspaces, setUserWorkspaces] = useState<Array<{ id: string; name: string }>>([])
  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [messages, setMessages] = useState(INITIAL_MESSAGES)
  const [processing, setProcessing] = useState({ shown: false, step: null as ProcessingStep | null })
  const [activeFile, setActiveFile] = useState("Policy.pdf")
  const [activePage, setActivePage] = useState(4)
  const [documentId, setDocumentId] = useState<string | null>(null)
  const [highlightedSnippet, setHighlightedSnippet] = useState<string | null>(null)
  const [allDocuments, setAllDocuments] = useState<Document[]>([])
  const [chunks, setChunks] = useState<{ page_number: number; content: string }[]>([])
  const [theme, setTheme] = useState<"dark" | "light">("dark")
  const [usage, setUsage] = useState<{
    workspaces: number
    workspacesLimit: number
    messages: number
    messagesLimit: number
    totalTokens: number
    totalCostUsd: number
  } | undefined>(undefined)
  const [chatSessions, setChatSessions] = useState<Array<{ id: string; title: string; created_at: string; updated_at: string }>>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [mobileTab, setMobileTab] = useState<"chat" | "documents">("chat")
  const [compareDocIds, setCompareDocIds] = useState<string[]>([])

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<"dark" | "light">).detail
      if (detail === "dark" || detail === "light") setTheme(detail)
    }
    window.addEventListener("documind:theme", handler)
    return () => window.removeEventListener("documind:theme", handler)
  }, [])

  const onDocumentSelect = useCallback(
    (docId: string) => {
      const doc = allDocuments.find((d) => d.id === docId)
      if (!doc) return
      setActiveFile(doc.file_name)
      setActivePage(1)
      setDocumentId(doc.id)
      setHighlightedSnippet(null)
      ;(async () => {
        try {
          const res = await fetch(`/api/documents?workspaceId=${activeWorkspaceId}`)
          if (!res.ok) return
          const data = await res.json()
          setChunks((data.chunksByDoc ?? {})[doc.id] ?? [])
        } catch {
          // ignore
        }
      })()
    },
    [allDocuments, activeWorkspaceId],
  )

  // Fetch user's workspaces and set active workspace
  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const supabase = createClient()
        const { data: workspaces, error } = await supabase
          .from("workspaces")
          .select("id, name")
          .eq("user_id", (await supabase.auth.getUser()).data.user?.id)
          .order("created_at", { ascending: true })

        if (error || !mounted) return

        if (workspaces && workspaces.length > 0) {
          setUserWorkspaces(workspaces)
          setActiveWorkspaceId(workspaces[0].id)
        } else {
          // Auto-create a default workspace if user has none
          const { data: newWs, error: createErr } = await supabase
            .from("workspaces")
            .insert({ user_id: (await supabase.auth.getUser()).data.user?.id, name: "General Workspace" })
            .select("id, name")
            .single()

          if (!createErr && newWs && mounted) {
            setUserWorkspaces([newWs])
            setActiveWorkspaceId(newWs.id)
          }
        }
      } catch {
        // ignore - will be handled by auth redirect
      } finally {
        // cleanup on mount/unmount
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  // Fetch usage limits
  useEffect(() => {
    fetch("/api/usage")
      .then((res) => res.json())
      .then((data) => setUsage(data))
      .catch((err) => {
        toast.error("Failed to load usage limits")
        console.error(err)
      })
  }, [])

  // Fetch documents for the active workspace
  useEffect(() => {
    if (!activeWorkspaceId) return
    let mounted = true
    ;(async () => {
      try {
        const res = await fetch(`/api/documents?workspaceId=${activeWorkspaceId}`)
        if (!res.ok) return
        const data = await res.json()
        const docs: Document[] = data.documents ?? []
        if (mounted && docs.length > 0) {
          setAllDocuments(docs)
          const policyDoc = docs.find((d) => d.file_name === "Policy.pdf")
          const defaultDoc = policyDoc ?? docs[0]
          setDocumentId(defaultDoc.id)
          setActiveFile(defaultDoc.file_name)
          setActivePage(defaultDoc.file_name === "Policy.pdf" ? 4 : 1)
          setChunks((data.chunksByDoc ?? {})[defaultDoc.id] ?? [])
        } else if (mounted) {
          setAllDocuments([])
          setDocumentId(null)
          setChunks([])
        }
      } catch (err) {
        toast.error("Failed to load documents")
        console.error(err)
      }
    })()
    return () => {
      mounted = false
    }
  }, [activeWorkspaceId])

  // Fetch chat sessions for the active workspace
  useEffect(() => {
    if (!activeWorkspaceId) return
    ;(async () => {
      try {
        const res = await fetch(`/api/sessions?workspaceId=${encodeURIComponent(activeWorkspaceId)}`)
        if (!res.ok) return
        const data = await res.json()
        setChatSessions(data.sessions ?? [])
      } catch (err) {
        // ignore transient errors
        console.error(err)
      }
    })()
  }, [activeWorkspaceId])

  const handleNewChat = useCallback(() => {
    setMobileSidebarOpen(false)
    setMessages(INITIAL_MESSAGES)
    setDocumentId(null)
    setActiveFile("Document")
    setActivePage(1)
    setHighlightedSnippet(null)
    setChunks([])
    setActiveSessionId(null)
  }, [])

  const handleSessionSelect = useCallback(
    async (sessionId: string) => {
      setMobileSidebarOpen(false)
      setActiveSessionId(sessionId)
      try {
        const res = await fetch(`/api/messages?sessionId=${encodeURIComponent(sessionId)}`)
        if (!res.ok) return
        const data = await res.json()
        const msgs: ChatMessage[] = (data.messages ?? []).map((m: { id: string; role: string; content: string }) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          text: m.content,
        }))
        setMessages(msgs.length > 0 ? msgs : INITIAL_MESSAGES)
        setDocumentId(null)
        setActiveFile("Document")
        setActivePage(1)
        setHighlightedSnippet(null)
        setChunks([])
      } catch (err) {
        console.error(err)
      }
    },
    [],
  )
  useEffect(() => {
    if (!activeWorkspaceId) return
    const hasProcessing = allDocuments.some((d) => d.status === "processing")
    if (!hasProcessing) return

    let cancelled = false
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/documents?workspaceId=${activeWorkspaceId}`)
        if (!res.ok || cancelled) return
        const data = await res.json()
        const docs: Document[] = data.documents ?? []
        if (cancelled) return
        setAllDocuments(docs)

        // Refresh chunks for active document when it becomes ready
        const activeId = documentId
        if (activeId) {
          const activeDoc = docs.find((d) => d.id === activeId)
          if (activeDoc?.status === "ready") {
            setChunks((data.chunksByDoc ?? {})[activeId] ?? [])
          }
        }
      } catch {
        // ignore transient polling errors
      }
    }, 2500)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [activeWorkspaceId, allDocuments, documentId])

  const workspace = userWorkspaces.find((w) => w.id === activeWorkspaceId)

  const selectWorkspace = useCallback((id: string) => {
    setMobileSidebarOpen(false)
    setActiveWorkspaceId(id)
  }, [])

  const onAssistantMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message])
  }, [])

  const onUserMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message])
  }, [])

  const onUsageRefresh = useCallback(() => {
    ;(async () => {
      try {
        const usageRes = await fetch("/api/usage")
        if (!usageRes.ok) return
        const data = await usageRes.json()
        setUsage(data)
      } catch {
        // ignore
      }
    })()
  }, [])

  const onDeleteDocument = useCallback(
    async (docId: string) => {
      if (!activeWorkspaceId) return
      const res = await fetch(
        `/api/documents?workspaceId=${encodeURIComponent(activeWorkspaceId)}&documentId=${encodeURIComponent(docId)}`,
        { method: "DELETE" },
      )
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || "Failed to delete document")
      }
      setAllDocuments((prev) => {
        const next = prev.filter((d) => d.id !== docId)
        if (documentId === docId) {
          setDocumentId(next[0]?.id ?? null)
          setActiveFile(next[0]?.file_name ?? "Document")
          setActivePage(1)
          setHighlightedSnippet(null)
          setChunks([])
        }
        return next
      })
      toast.success("Document removed")
    },
    [activeWorkspaceId, documentId],
  )

  const handleCitation = useCallback(
    (file: string, page: number, docId: string, snippet: string) => {
      setMobileTab("documents")
      setActiveFile(file)
      setActivePage(page)
      setDocumentId(docId)
      setHighlightedSnippet(snippet)
      let doc = allDocuments.find((d) => d.id === docId)
      if (!doc) {
        doc = allDocuments.find((d) => d.file_name === file)
      }
      if (doc) {
        ;(async () => {
          try {
            const res = await fetch(`/api/documents?workspaceId=${activeWorkspaceId}`)
            if (!res.ok) return
            const data = await res.json()
            setChunks((data.chunksByDoc ?? {})[doc.id] ?? [])
          } catch {
            // ignore
          }
        })()
      }
    },
    [allDocuments, activeWorkspaceId],
  )

  const onCreateWorkspace = useCallback(async (name: string) => {
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      const message = err.error || "Failed to create workspace"
      toast.error(message)
      throw new Error(message)
    }
    const { workspace } = await res.json()
    setUserWorkspaces((prev) => [...prev, workspace])
    setActiveWorkspaceId(workspace.id)
    toast.success(`Workspace "${workspace.name}" created`)
    ;(async () => {
      try {
        const usageRes = await fetch("/api/usage")
        if (!usageRes.ok) return
        const data = await usageRes.json()
        setUsage(data)
      } catch {
        // ignore
      }
    })()
  }, [])

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

  const onImport = useCallback(
    async (payload: { type: "file"; file: File } | { type: "url"; url: string }) => {
      if (!activeWorkspaceId) return
      setProcessing({ shown: true, step: "uploading" })
      await sleep(400)

      setProcessing({ shown: true, step: "reading" })
      const formData = new FormData()
      formData.append("workspaceId", activeWorkspaceId)
      if (payload.type === "file") {
        formData.append("file", payload.file)
      } else {
        formData.append("url", payload.url)
      }

      const res = await fetch("/api/ingest", { method: "POST", body: formData })
      if (!res.ok) {
        const errText = await res.text()
        let errMessage = "Ingest failed"
        // Sanitize raw HTML error pages from Next.js/Vercel serverless
        const trimmed = errText.trim()
        if (
          trimmed.startsWith("<!DOCTYPE") ||
          trimmed.startsWith("<html") ||
          trimmed.includes("<script")
        ) {
          errMessage = `Server error (${res.status}) during file ingestion`
        } else {
          try {
            const errBody = JSON.parse(trimmed)
            errMessage = errBody.error || errMessage
          } catch {
            errMessage = trimmed || errMessage
          }
        }
        // Truncate to max 180 characters
        if (errMessage.length > 180) {
          errMessage = errMessage.slice(0, 177) + "..."
        }
        setProcessing({ shown: false, step: null })
        toast.error(errMessage)
        return
      }

      const result = await res.json()
      const documentId = result.documentId as string | undefined
      setProcessing({ shown: true, step: "processing" })
      toast.message("Document queued", {
        description: "Processing in background. This page will update when ready.",
      })

      const pollUntilReady = async () => {
        const maxAttempts = 45
        for (let i = 0; i < maxAttempts; i++) {
          await sleep(2000)
          try {
            const docsRes = await fetch(`/api/documents?workspaceId=${activeWorkspaceId}`)
            if (!docsRes.ok) continue
            const data = await docsRes.json()
            const docs: Document[] = data.documents ?? []
            setAllDocuments(docs)

            const target =
              (documentId ? docs.find((d) => d.id === documentId) : undefined) ??
              docs.find((d) => d.file_name === result.file_name) ??
              docs[0]

            if (target) {
              setDocumentId(target.id)
              setActiveFile(target.file_name)
              setChunks((data.chunksByDoc ?? {})[target.id] ?? [])
            }

            const status = target?.status
            if (status === "ready") {
              setProcessing({ shown: true, step: "ready" })
              toast.success("Document ready", {
                description: `${target?.file_name ?? "Document"} is indexed and ready to chat.`,
              })
              await sleep(800)
              setProcessing({ shown: false, step: null })
              return
            }
            if (status === "error") {
              setProcessing({ shown: false, step: null })
              toast.error("Document processing failed")
              return
            }
          } catch {
            // keep polling
          }
        }
        setProcessing({ shown: false, step: null })
        toast.error("Processing is taking longer than expected. Refresh to check status.")
      }

      void pollUntilReady()
    },
    [activeWorkspaceId],
  )

  if (!activeWorkspaceId) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-white/80 dark:bg-[#1A0E33]/75">
        <div className="text-sm text-slate-600 dark:text-[#94A3B8]">Loading workspace…</div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative h-[100dvh] w-full overflow-hidden flex flex-col md:flex-row p-3 gap-3 transition-colors duration-500",
        theme === "dark"
          ? "bg-[#120826] text-slate-100"
          : "bg-[#eef3fb] text-slate-900"
      )}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className={cn("aurora-orb absolute -top-24 -left-16 h-80 w-80 rounded-full blur-[120px]", theme === "dark" ? "bg-purple-600/32" : "bg-purple-400/20")} />
        <div className={cn("aurora-orb-delay absolute top-1/3 right-[20%] h-96 w-96 rounded-full blur-[120px]", theme === "dark" ? "bg-amber-400/22" : "bg-amber-300/25")} />
        <div className={cn("aurora-orb absolute bottom-[-80px] right-[-40px] h-80 w-80 rounded-full blur-[120px]", theme === "dark" ? "bg-purple-600/22" : "bg-purple-300/20")} />
        <div className={cn("absolute inset-0", theme === "dark" ? "bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.16),transparent_55%)]" : "bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.10),transparent_55%)]")} />
      </div>
      <Toaster />
      <div className="md:hidden sticky top-0 z-40 shrink-0 flex items-center justify-between px-3 py-2 border-b backdrop-blur-md bg-[#120826]/90 dark:bg-white/90">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setMobileSidebarOpen(true)
            }}
            className="p-2.5 min-w-[44px] min-h-[44px] rounded-md text-white dark:text-slate-900 hover:bg-white/20 dark:hover:bg-black/10"
            aria-label="Menu"
          >
            {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex items-center gap-1 rounded-lg border border-white/20 dark:border-black/20 bg-white/10 dark:bg-black/10 px-0.5">
            <button
              onClick={() => setMobileTab("chat")}
              className={`px-3 py-1.5 text-xs rounded-md transition ${mobileTab === "chat" ? "bg-white/30 dark:bg-black/30 text-white dark:text-slate-900" : "text-white/70 dark:text-slate-400"}`}
            >
              Chat
            </button>
            <button
              onClick={() => setMobileTab("documents")}
              className={`px-3 py-1.5 text-xs rounded-md transition ${mobileTab === "documents" ? "bg-white/30 dark:bg-black/30 text-white dark:text-slate-900" : "text-white/70 dark:text-slate-400"}`}
            >
              Document Viewer
            </button>
          </div>
        </div>
      {!mobileSidebarOpen && (
        <Sidebar
          activeWorkspaceId={activeWorkspaceId}
          onWorkspaceChange={selectWorkspace}
          usage={usage}
          onImport={onImport}
          onCreateWorkspace={onCreateWorkspace}
          userWorkspaces={userWorkspaces}
          allDocuments={allDocuments}
          onDocumentSelect={onDocumentSelect}
          onDeleteDocument={onDeleteDocument}
          chatSessions={chatSessions}
          activeSessionId={activeSessionId}
          onNewChat={handleNewChat}
          onSessionSelect={handleSessionSelect}
          compareDocIds={compareDocIds}
          onCompareDocIdsChange={setCompareDocIds}
          className={cn(
            "hidden md:block relative z-10 backdrop-blur-2xl border rounded-2xl transition-all duration-500",
            theme === "dark"
              ? "bg-[#1A0E33]/75 border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "bg-white/75 border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]"
          )}
        />
      )}
      {mobileSidebarOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setMobileSidebarOpen(false)} aria-label="Close drawer" />
          <aside className={cn("fixed inset-y-0 left-0 z-50 w-72 md:hidden flex flex-col h-full overflow-hidden shadow-2xl border-r", theme === "dark" ? "bg-[#16102b] text-slate-100 border-purple-500/20" : "bg-white text-slate-900 border-purple-200")}>
            <div className={cn("flex items-center justify-between shrink-0 px-4 py-3 border-b", theme === "dark" ? "border-purple-500/20" : "border-purple-200")}>
              <span className={cn("font-semibold", theme === "dark" ? "text-slate-100" : "text-slate-900")}>Navigation</span>
              <button
                onClick={() => setMobileSidebarOpen(false)}
                className={cn("p-2 rounded-md", theme === "dark" ? "hover:bg-white/10 text-white" : "hover:bg-slate-100 text-slate-900")}
                aria-label="Close sidebar"
              >
                <X size={18} />
              </button>
            </div>
            <Sidebar
              activeWorkspaceId={activeWorkspaceId}
              onWorkspaceChange={selectWorkspace}
              usage={usage}
              onImport={onImport}
              onCreateWorkspace={onCreateWorkspace}
              userWorkspaces={userWorkspaces}
              allDocuments={allDocuments}
              onDocumentSelect={onDocumentSelect}
              onDeleteDocument={onDeleteDocument}
              chatSessions={chatSessions}
              activeSessionId={activeSessionId}
              onNewChat={handleNewChat}
              onSessionSelect={handleSessionSelect}
              compareDocIds={compareDocIds}
              onCompareDocIdsChange={setCompareDocIds}
              onClose={() => setMobileSidebarOpen(false)}
              className="flex-1 overflow-y-auto border-0 shadow-none rounded-none bg-transparent"
            />
          </aside>
        </>
      )}
      <div className={cn(
        "relative z-10 flex-1 min-w-0 overflow-hidden flex flex-col md:flex-row backdrop-blur-2xl border rounded-2xl transition-all duration-500 pt-10 md:pt-0",
        theme === "dark"
          ? "bg-[#1A0E33]/75 border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
          : "bg-white/75 border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]"
      )}>
        {/* Mobile: Chat or Document Viewer (single column, hidden on desktop) */}
        <div className="md:hidden flex-1 min-w-0 overflow-hidden flex flex-col">
          {mobileTab === "documents" ? (
            <DocumentViewer
              file={activeFile}
              page={activePage}
              documentId={documentId}
              documentChunks={chunks}
              highlightedSnippet={highlightedSnippet}
              onPageChange={setActivePage}
              workspaceId={activeWorkspaceId}
              className={cn(
                "relative z-10 backdrop-blur-2xl border rounded-2xl overflow-hidden w-full max-w-none shrink-0 transition-all duration-500 mb-4",
                theme === "dark"
                  ? "bg-[#1A0E33]/75 border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
                  : "bg-white/75 border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]"
              )}
              allDocuments={allDocuments}
              onDocumentSelect={onDocumentSelect}
            />
          ) : (
            <ChatPanel
              workspace={{
                id: activeWorkspaceId,
                name: workspace?.name ?? "Workspace",
                file: activeFile,
                page: activePage,
              }}
              messages={messages}
              onUserMessage={onUserMessage}
              onAssistantMessage={onAssistantMessage}
              onCitation={handleCitation}
              onUsageRefresh={onUsageRefresh}
              onImport={onImport}
              processing={processing}
              onToggleProcessing={() =>
                setProcessing((prev) =>
                  prev.shown ? { shown: false, step: null } : { shown: true, step: "uploading" },
                )
              }
              bannerDismissed={bannerDismissed}
              onDismissBanner={() => setBannerDismissed(true)}
              compareDocIds={compareDocIds}
              activeSessionId={activeSessionId}
              theme={theme}
            />
          )}
        </div>
        {/* Desktop: ChatPanel + DocumentViewer side by side (hidden on mobile) */}
        <div className="hidden md:flex flex-1 min-w-0 overflow-hidden flex h-full gap-0">
          <ChatPanel
            workspace={{
              id: activeWorkspaceId,
              name: workspace?.name ?? "Workspace",
              file: activeFile,
              page: activePage,
            }}
            messages={messages}
            onUserMessage={onUserMessage}
            onAssistantMessage={onAssistantMessage}
            onCitation={handleCitation}
            onUsageRefresh={onUsageRefresh}
            onImport={onImport}
            processing={processing}
            onToggleProcessing={() =>
              setProcessing((prev) =>
                prev.shown ? { shown: false, step: null } : { shown: true, step: "uploading" },
              )
            }
            bannerDismissed={bannerDismissed}
            onDismissBanner={() => setBannerDismissed(true)}
            compareDocIds={compareDocIds}
            activeSessionId={activeSessionId}
            theme={theme}
            className="flex-1 min-w-0"
          />
          <DocumentViewer
            file={activeFile}
            page={activePage}
            documentId={documentId}
            documentChunks={chunks}
            highlightedSnippet={highlightedSnippet}
            onPageChange={setActivePage}
            workspaceId={activeWorkspaceId}
            className={cn(
              "relative z-10 backdrop-blur-2xl border rounded-2xl overflow-hidden w-[430px] xl:w-[470px] shrink-0 transition-all duration-500",
              theme === "dark"
                ? "bg-[#1A0E33]/75 border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
                : "bg-white/75 border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]"
            )}
            allDocuments={allDocuments}
            onDocumentSelect={onDocumentSelect}
          />
        </div>
      </div>
    </div>
  )
}
