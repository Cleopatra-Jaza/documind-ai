"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import dynamic from "next/dynamic"
import { ChatPanel, type ChatMessage } from "@/components/ChatPanel"
import { Sidebar } from "@/components/Sidebar"
import { Toaster } from "@/components/ui/sonner"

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

const WORKSPACES: Workspace[] = [
  { id: "hr", name: "HR Policies", file: "Policy.pdf", page: 4 },
  { id: "product", name: "Product Docs", file: "Product Handbook.pdf", page: 1 },
]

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
        file: "Policy.pdf",
        page: 4,
        documentId: "doc-policy",
        snippet:
          "Remote work is available to all full-time employees after completing a 90-day onboarding period. Eligible employees may work remotely up to three days per week, subject to manager approval. Employees approved for remote work must maintain core collaboration hours from 10:00 AM to 4:00 PM in their local time zone. A one-time equipment stipend of up to $500 is available for approved home office setups.",
      },
    ],
    suggestions: ["How do I submit a request?", "Are there any exceptions?", "Equipment allowance?"],
  },
]

export function DashboardClient() {
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<"hr" | "product">("hr")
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
  const [usage, setUsage] = useState<{
    workspaces: number
    workspacesLimit: number
    messages: number
    messagesLimit: number
  } | undefined>(undefined)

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
    let mounted = true
    ;(async () => {
      try {
        const res = await fetch(`/api/documents?workspaceId=${activeWorkspaceId}`)
        if (!res.ok) return
        const data = await res.json()
        const docs: Document[] = data.documents ?? []
        if (mounted && docs.length > 0) {
          setAllDocuments(docs)
          // Default to Policy.pdf if it exists, otherwise first document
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

  const workspace = WORKSPACES.find((w) => w.id === activeWorkspaceId)!

  const selectWorkspace = useCallback((id: string) => {
    setActiveWorkspaceId(id as "hr" | "product")
  }, [])

  const onAssistantMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message])
  }, [])

  const handleCitation = useCallback(
    (file: string, page: number, docId: string, snippet: string) => {
      setActiveFile(file)
      setActivePage(page)
      setDocumentId(docId)
      setHighlightedSnippet(snippet)
      // Try matching by document ID first, then fall back to file name
      let doc = allDocuments.find((d) => d.id === docId)
      if (!doc) {
        doc = allDocuments.find((d) => d.file_name === file)
      }
      if (doc) {
        setActiveDocument(doc)
        // Fetch chunks for this document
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
      throw new Error(err.error || "Failed to create workspace")
    }
    const { workspace } = await res.json()
    setActiveWorkspaceId(workspace.id as "hr" | "product")
    // Refresh usage counter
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
        const err = await res.json().catch(() => ({}))
        setProcessing({ shown: false, step: null })
        toast.error(err.error || "Ingest failed")
        return
      }

      setProcessing({ shown: true, step: "processing" })
      await sleep(600)
      setProcessing({ shown: false, step: null })

      const result = await res.json()
      toast.success("Document ready", {
        description: `Indexed ${result.page_count ?? 0} page(s) and ${result.chunks ?? 0} chunk(s).`,
      })

      // Refresh documents list for the current workspace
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

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-[#0f1117] text-[#E4E4E7]">
      <Toaster />
      <Sidebar
        activeWorkspaceId={activeWorkspaceId}
        onWorkspaceChange={selectWorkspace}
        usage={usage}
        onImport={onImport}
        onCreateWorkspace={onCreateWorkspace}
      />
      <div className="flex-1 min-w-0 overflow-hidden flex flex-col">
        <ChatPanel
          workspace={{ id: activeWorkspaceId, name: workspace.name, file: activeFile, page: activePage }}
          messages={messages}
          onAssistantMessage={onAssistantMessage}
          onCitation={handleCitation}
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
        className="w-[380px] shrink-0"
      />
    </div>
  )
}
