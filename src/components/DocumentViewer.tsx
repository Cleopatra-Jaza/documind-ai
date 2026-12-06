"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, FileText, RefreshCw } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

if (typeof window !== "undefined") {
  ;(globalThis as any).pdfjs = (globalThis as any).pdfjs || {}
  ;(globalThis as any).pdfjs.GlobalWorkerOptions =
    (globalThis as any).pdfjs.GlobalWorkerOptions || {}
  ;(globalThis as any).pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@6.5.438/legacy/build/pdf.worker.mjs`
}

interface Document {
  id: string
  file_name: string
  page_count: number
  storage_path: string | null
  status: string
  storage_url: string | null
}

interface DocumentViewerProps {
  file: string
  page: number
  documentId: string | null
  document: Document | null
  storageUrl: string | null
  documentChunks: { page_number: number; content: string }[]
  highlightedSnippet: string | null
  onPageChange: (page: number) => void
  className?: string
  allDocuments?: Document[]
  onDocumentSelect?: (docId: string) => void
}

export function DocumentViewer({
  file,
  page,
  documentId,
  document,
  storageUrl,
  documentChunks,
  highlightedSnippet,
  onPageChange,
  className,
  allDocuments = [],
  onDocumentSelect,
}: DocumentViewerProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(documentId || null)
  const pageRef = useRef<HTMLDivElement>(null)

  // Group chunks by page_number
  const fallbackDemoChunks: { page_number: number; content: string }[] = [
    {
      page_number: 4,
      content:
        "Remote work is available to all full-time employees after completing a 90-day onboarding period. Eligible employees may work remotely up to three days per week, subject to manager approval. Employees approved for remote work must maintain core collaboration hours from 10:00 AM to 4:00 PM in their local time zone. A one-time equipment stipend of up to $500 is available for approved home office setups.",
    },
  ]

  const effectiveChunks =
    documentChunks.length > 0 ? documentChunks : fallbackDemoChunks
  const chunksByPage: Record<number, { page_number: number; content: string }[]> = {}
  for (const chunk of effectiveChunks) {
    if (!chunksByPage[chunk.page_number]) {
      chunksByPage[chunk.page_number] = []
    }
    chunksByPage[chunk.page_number].push(chunk)
  }

  const currentPageChunks = chunksByPage[page] ?? []
  const maxPage = Math.max(...Object.keys(chunksByPage).map(Number), 1)
  const isPdfMode = Boolean(pdfUrl)
  const totalPages = isPdfMode
    ? numPages ?? document?.page_count ?? 1
    : maxPage

  const displayFile = file || "Document"

  // Fetch signed URL from Supabase storage
  useEffect(() => {
    let mounted = true

    if (!documentId || storageUrl) {
      if (storageUrl) {
        setPdfUrl(storageUrl)
        setLoading(false)
      } else if (!documentId) {
        setPdfUrl(null)
        setLoading(false)
      }
      return
    }

    ;(async () => {
      try {
        const supabase = createClient()
        const { data: doc, error: docErr } = await supabase
          .from("documents")
          .select("storage_path")
          .eq("id", documentId)
          .single()

        if (docErr || !doc?.storage_path) {
          if (mounted) setLoading(false)
          return
        }

        const { data, error } = await supabase.storage
          .from("documents")
          .createSignedUrl(doc.storage_path, 3600)

        if (!error && data?.signedUrl && mounted) {
          setPdfUrl(data.signedUrl)
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false)
      }
    })()

    return () => {
      mounted = false
    }
  }, [documentId, storageUrl])

  // Highlight snippet in the PDF text layer
  useEffect(() => {
    if (!highlightedSnippet || !pageRef.current) return
    const container = pageRef.current
    const textLayer = container.querySelector(".textLayer")
    if (!textLayer) return

    const walker = globalThis.document.createTreeWalker(textLayer, NodeFilter.SHOW_TEXT)
    const textNodes: Text[] = []
    let node: Node | null
    while ((node = walker.nextNode())) {
      textNodes.push(node as Text)
    }

    const fullText = textNodes.map((n) => n.textContent ?? "").join("")
    const idx = fullText.indexOf(highlightedSnippet)
    if (idx === -1) return

    let pos = 0
    let startNode: Text | null = null
    let startOffset = 0
    let endNode: Text | null = null
    let endOffset = 0

    for (const textNode of textNodes) {
      const len = (textNode.textContent ?? "").length
      if (!startNode && pos <= idx && idx < pos + len) {
        startNode = textNode
        startOffset = idx - pos
      }
      if (startNode && pos <= idx + highlightedSnippet.length && idx + highlightedSnippet.length <= pos + len) {
        endNode = textNode
        endOffset = idx + highlightedSnippet.length - pos
        break
      }
      pos += len
    }

    if (startNode && endNode && startNode === endNode) {
      const text = startNode.textContent ?? ""
      const match = text.slice(startOffset, endOffset)
      const el = globalThis.document.createElement("mark")
      el.className = "bg-blue-100/90 border-l-4 border-blue-600 px-3 py-2 rounded-r-md text-slate-900"
      el.textContent = match
      startNode.splitText(startOffset)
      const afterNode = startNode.splitText(match.length)
      startNode.parentElement?.insertBefore(el, afterNode)
    }
    container.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [highlightedSnippet, page])

  const onDocumentLoadSuccess = useCallback(
    ({ numPages }: { numPages: number }) => {
      setNumPages(numPages)
      setLoading(false)
    },
    [],
  )

  const goToPage = useCallback(
    (next: number) => {
      const target = Math.min(Math.max(next, 1), totalPages)
      onPageChange(target)
    },
    [totalPages, onPageChange],
  )

  const highlightedChunkIndex = currentPageChunks.findIndex(
    (c) => highlightedSnippet && c.content.includes(highlightedSnippet),
  )

  const handleDocumentSelect = (docId: string) => {
    setSelectedDocumentId(docId)
    if (onDocumentSelect) {
      onDocumentSelect(docId)
    }
  }

  // Sync selected document state
  useEffect(() => {
    if (!selectedDocumentId || !allDocuments.length) return
    const doc = allDocuments.find((d) => d.id === selectedDocumentId)
    if (!doc || doc.id === documentId) return
    onDocumentSelect?.(doc.id)
  }, [selectedDocumentId, allDocuments, documentId, onDocumentSelect])

  if (!document && effectiveChunks.length === 0) {
    return (
      <div className="flex h-[100dvh] flex-col bg-[#0f1117] min-w-0">
        <header className="flex h-12 items-center justify-between shrink-0 border-b border-white/10 bg-[#161922] px-4">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-[#3b82f6]" />
            <div className="flex flex-col leading-none">
              <div className="text-sm font-semibold text-white">{displayFile}</div>
              <div className="flex items-center gap-1 text-xs text-[#94A3B8]">
                <span aria-hidden="true">•</span>
                <span>Page {page}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
              className="text-xs border-white/20 text-[#94A3B8] hover:text-white disabled:opacity-40 disabled:pointer-events-none px-2.5"
            >
              <ChevronLeft size={16} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => goToPage(page + 1)}
              className="text-xs border-white/20 text-[#94A3B8] hover:text-white disabled:opacity-40 disabled:pointer-events-none px-2.5"
            >
              <ChevronRight size={16} />
            </Button>
            <span className="text-xs text-[#A1A1AA]">{page} of {totalPages}</span>
            <Button variant="ghost" size="icon-sm" className="size-8 text-[#94A3B8] hover:text-white" aria-label="Refresh document">
              <RefreshCw size={16} />
            </Button>
          </div>
        </header>
        <div className="flex-1 items-center justify-center bg-[#0f1117]/30">
          <div className="text-sm text-[#94A3B8]">No document selected.</div>
        </div>
      </div>
    )
  }

  const headerNav = (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => goToPage(page - 1)}
        className="text-xs border-white/20 text-[#94A3B8] hover:text-white disabled:opacity-40 disabled:pointer-events-none px-2.5"
      >
        <ChevronLeft size={16} />
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => goToPage(page + 1)}
        className="text-xs border-white/20 text-[#94A3B8] hover:text-white disabled:opacity-40 disabled:pointer-events-none px-2.5"
      >
        <ChevronRight size={16} />
      </Button>
      <span className="text-xs text-[#A1A1AA]">{page} of {totalPages}</span>
      <Button variant="ghost" size="icon-sm" className="size-8 text-[#94A3B8] hover:text-white" aria-label="Refresh document">
        <RefreshCw size={16} />
      </Button>
    </div>
  )

  return (
    <div className={cn("flex h-[100dvh] flex-col bg-[#0f1117] min-w-0", className)}>
      <header className="flex h-12 items-center justify-between shrink-0 border-b border-white/10 bg-[#161922] px-4">
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-[#3b82f6]" />
          <div className="flex flex-col leading-none">
            <div className="text-sm font-semibold text-white">{displayFile}</div>
            <div className="flex items-center gap-1 text-xs text-[#94A3B8]">
              <span aria-hidden="true">•</span>
              <span>Page {page}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {allDocuments && allDocuments.length > 1 && (
            <select
              value={selectedDocumentId || documentId || ""}
              onChange={(e) => handleDocumentSelect(e.target.value)}
              className="text-xs border border-white/20 bg-[#0f1117] text-[#A1A1AA] px-2 py-1 rounded focus:border-[#3b82f6] outline-none"
            >
              {allDocuments.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.file_name}
                </option>
              ))}
            </select>
          )}
          {headerNav}
        </div>
      </header>

      {/* White paper document sheet */}
      <div className="flex-1 flex items-center justify-center bg-[#0f1117]/30 p-6">
        <div className="w-full max-w-[440px] bg-white text-slate-900 rounded-xl shadow-2xl p-7 min-h-[520px] mx-auto overflow-hidden flex flex-col">
          {/* Header */}
          <div className="mb-6 border-b border-slate-200 pb-3 flex items-center gap-2">
            <FileText size={16} className="text-blue-600" />
            <div className="flex flex-col leading-none">
              <div className="text-sm font-medium text-slate-900">{file}</div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <span aria-hidden="true">•</span>
                <span>Page {page} of {totalPages}</span>
              </div>
            </div>
          </div>

          {/* Document content */}
          <div ref={pageRef} className="h-[calc(100vh-170px)] overflow-y-auto pr-2">
            {currentPageChunks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <FileText size={32} className="mb-2 opacity-40" />
                <div className="text-sm">No content on this page</div>
              </div>
            ) : (
              <>
                {currentPageChunks.map((chunk, idx) => (
                  <div
                    key={idx}
                    ref={highlightedChunkIndex === idx ? pageRef : undefined}
                    className={cn(
                      "rounded-lg border border-slate-200 p-4 transition-colors",
                      highlightedSnippet && highlightedChunkIndex === idx
                        ? "bg-blue-100/90 border-l-4 border-blue-600 px-3 py-2 rounded-r-md text-slate-900"
                        : "bg-slate-50 border-white hover:bg-slate-100",
                    )}
                  >
                    <div className="text-xs font-semibold text-blue-600 mb-2 uppercase tracking-tighter">
                      Page {chunk.page_number}
                    </div>
                    <div className="text-sm leading-relaxed text-slate-800">
                      {chunk.content}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
