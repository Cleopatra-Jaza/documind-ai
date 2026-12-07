"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import dynamic from "next/dynamic"
import { ChatPanel, type ChatMessage } from "@/components/ChatPanel"
import { Sidebar } from "@/components/Sidebar"
import { Toaster } from "@/components/ui/sonner"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"

const DocumentViewer = dynamic(
  () =>
    import("@/components/DocumentViewer").then((mod) => mod.DocumentViewer),
  { ssr: false, loading: () => <div className="flex-1 items-center justify-center bg-[#0f1117]" /> },
)

type ProcessingStep = "uploading" | "reading" | "processing" | "ready"

interface Workspace {
  id: string
  name: string
  file: string
  page: number
}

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
  const [activeDocument, setActiveDocument] = useState<Document | null>(null)
  const [allDocuments, setAllDocuments] = useState<Document[]>([])
  const [chunks, setChunks] = useState<{ page_number: number; content: string }[]>([])
  const [theme, setTheme] = useState<"dark" | "light">("dark")
  const [usage, setUsage] = useState<{
    workspaces: number
    workspacesLimit: number
    messages: number
    messagesLimit: number
  } | undefined>(undefined)

  const supabase = createClient()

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
      setActiveDocument(doc)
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
          setActiveDocument(defaultDoc)
          setDocumentId(defaultDoc.id)
          setActiveFile(defaultDoc.file_name)
          setActivePage(defaultDoc.file_name === "Policy.pdf" ? 4 : 1)
          setChunks((data.chunksByDoc ?? {})[defaultDoc.id] ?? [])
        } else if (mounted) {
          setAllDocuments([])
          setActiveDocument(null)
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

  const workspace = userWorkspaces.find((w) => w.id === activeWorkspaceId)

  const selectWorkspace = useCallback((id: string) => {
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
          const fallback = next[0] ?? null
          setActiveDocument(fallback)
          setDocumentId(fallback?.id ?? null)
          setActiveFile(fallback?.file_name ?? "Document")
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
      setActiveFile(file)
      setActivePage(page)
      setDocumentId(docId)
      setHighlightedSnippet(snippet)
      let doc = allDocuments.find((d) => d.id === docId)
      if (!doc) {
        doc = allDocuments.find((d) => d.file_name === file)
      }
      if (doc) {
        setActiveDocument(doc)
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
      await sleep(700)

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

      setProcessing({ shown: true, step: "processing" })
      await sleep(600)
      setProcessing({ shown: false, step: null })

      const result = await res.json()
      toast.success("Document ready", {
        description: `Indexed ${result.page_count ?? 0} page(s) and ${result.chunks ?? 0} chunk(s).`,
      })

      ;(async () => {
        try {
          const docsRes = await fetch(`/api/documents?workspaceId=${activeWorkspaceId}`)
          if (!docsRes.ok) return
          const data = await docsRes.json()
          const docs: Document[] = data.documents ?? []
          if (docs.length > 0) {
            setAllDocuments(docs)
            const newDoc = docs.find((d) => d.id === result.documentId) ?? docs[0]
            setActiveDocument(newDoc)
            setDocumentId(newDoc.id)
            setActiveFile(newDoc.file_name)
            setActivePage(newDoc.file_name === "Policy.pdf" ? 4 : 1)
            setChunks((data.chunksByDoc ?? {})[newDoc.id] ?? [])
          }
        } catch {
          // ignore
        }
      })()
    },
    [activeWorkspaceId],
  )

  if (!activeWorkspaceId) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-[#0f1117]">
        <div className="text-sm text-[#94A3B8]">Loading workspace…</div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative flex h-[100dvh] w-full overflow-hidden p-3 gap-3 transition-colors duration-500",
        theme === "dark"
          ? "bg-[#090c12] text-slate-100"
          : "bg-[#eef3fb] text-slate-900"
      )}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className={cn("aurora-orb absolute -top-24 -left-16 h-80 w-80 rounded-full blur-[120px]", theme === "dark" ? "bg-blue-600/20" : "bg-blue-400/20")} />
        <div className={cn("aurora-orb-delay absolute top-1/3 right-[20%] h-96 w-96 rounded-full blur-[120px]", theme === "dark" ? "bg-indigo-600/15" : "bg-indigo-300/25")} />
        <div className={cn("aurora-orb absolute bottom-[-80px] right-[-40px] h-80 w-80 rounded-full blur-[120px]", theme === "dark" ? "bg-cyan-500/15" : "bg-cyan-300/20")} />
        <div className={cn("absolute inset-0", theme === "dark" ? "bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.12),transparent_55%)]" : "bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.10),transparent_55%)]")} />
      </div>
      <Toaster />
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
        className={cn(
          "relative z-10 backdrop-blur-2xl border rounded-2xl overflow-hidden w-[270px] shrink-0 transition-all duration-500",
          theme === "dark"
            ? "bg-[#111625]/75 border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
            : "bg-white/75 border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]"
        )}
      />
      <div className={cn(
        "relative z-10 flex-1 min-w-0 overflow-hidden flex flex-col backdrop-blur-2xl border rounded-2xl transition-all duration-500",
        theme === "dark"
          ? "bg-[#111625]/75 border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
          : "bg-white/75 border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]"
      )}>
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
        />
      </div>
      <DocumentViewer
        file={activeFile}
        page={activePage}
        documentId={documentId}
        document={activeDocument}
        storageUrl={activeDocument?.storage_url ?? null}
        documentChunks={chunks}
        highlightedSnippet={highlightedSnippet}
        onPageChange={setActivePage}
        workspaceId={activeWorkspaceId}
        className={cn(
          "relative z-10 backdrop-blur-2xl border rounded-2xl overflow-hidden w-[430px] xl:w-[470px] shrink-0 transition-all duration-500",
          theme === "dark"
            ? "bg-[#111625]/75 border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
            : "bg-white/75 border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]"
        )}
        allDocuments={allDocuments}
        onDocumentSelect={onDocumentSelect}
      />
    </div>
  )
}
