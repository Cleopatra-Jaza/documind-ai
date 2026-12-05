"use client"

import { useCallback, useEffect, useState } from "react"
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

export default function Page() {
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
      .catch(() => {})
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
      } catch {
        // ignore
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

  return (
    <div className="flex h-[100dvh] w-full bg-[#0f1117] text-[#E4E4E7]">
      <Toaster />
      <Sidebar
        activeWorkspaceId={activeWorkspaceId}
        onWorkspaceChange={selectWorkspace}
        usage={usage}
      />
      <div className="flex-1 flex flex-col min-w-0">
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
      />
    </div>
  )
}
