"use client"

import { useCallback, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, FileText, Loader2, RefreshCw, Search, Sparkles, X } from "lucide-react"
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion"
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
  workspaceId?: string | null
}

function formatDocTitle(title: string) {
  return title
    .replace(/\.[^/.]+$/, "")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase())
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, "ig"))
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="bg-amber-200 text-slate-900 rounded px-0.5">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

function renderFormattedContent(content: string, highlightedSnippet: string | null) {
  const sentences = content
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const blocks: Array<{ type: "heading" | "bullet" | "text" | "highlight"; text: string }> = []

  // Add a lightweight structured feel for policy-like content
  if (/remote work/i.test(content)) {
    blocks.push({ type: "heading", text: "Remote Work Policy" })
  } else if (/product specifications/i.test(content)) {
    blocks.push({ type: "heading", text: "Product Overview" })
  }

  for (const sentence of sentences) {
    const isMatch =
      Boolean(highlightedSnippet) &&
      (sentence.includes(highlightedSnippet as string) ||
        (highlightedSnippet as string).includes(sentence) ||
        sentence.toLowerCase().includes((highlightedSnippet as string).toLowerCase().slice(0, 40)))

    if (isMatch) {
      blocks.push({ type: "highlight", text: sentence })
      continue
    }

    // Render key policy sentences as bullets for readability
    if (
      /eligible employees|core collaboration hours|equipment stipend|international arrangements|subject to manager approval|case-by-case approval/i.test(
        sentence,
      )
    ) {
      blocks.push({ type: "bullet", text: sentence })
    } else {
      blocks.push({ type: "text", text: sentence })
    }
  }

  return blocks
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
  workspaceId,
}: DocumentViewerProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const pageRef = useRef<HTMLDivElement>(null)
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(documentId || null)
  const [searchQuery, setSearchQuery] = useState("")
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [summaryData, setSummaryData] = useState<{ summary: string; keyPoints: string[]; fileName?: string } | null>(null)

  const tiltX = useMotionValue(0)
  const tiltY = useMotionValue(0)
  const rotateX = useSpring(useTransform(tiltY, [-0.5, 0.5], [3, -3]), { stiffness: 180, damping: 20 })
  const rotateY = useSpring(useTransform(tiltX, [-0.5, 0.5], [-3, 3]), { stiffness: 180, damping: 20 })

  const handlePaperMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    tiltX.set(x)
    tiltY.set(y)
  }
  const handlePaperMouseLeave = () => {
    tiltX.set(0)
    tiltY.set(0)
  }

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
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const visibleChunks = normalizedQuery
    ? currentPageChunks.filter((c) => c.content.toLowerCase().includes(normalizedQuery))
    : currentPageChunks

  const maxPage = Math.max(...Object.keys(chunksByPage).map(Number), 1)

  const isPdfMode = Boolean(pdfUrl)
  const totalPages = isPdfMode
    ? numPages ?? document?.page_count ?? 1
    : maxPage

  const docTitle = formatDocTitle(file || "Document")
  const displayFile = file || "Document"

  const goToPage = useCallback(
    (next: number) => {
      const target = Math.min(Math.max(next, 1), totalPages)
      onPageChange(target)
    },
    [totalPages, onPageChange],
  )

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

  const handleDocumentSelect = (docId: string) => {
    setSelectedDocumentId(docId)
    if (onDocumentSelect) {
      onDocumentSelect(docId)
    }
  }

  const handleSummarize = async () => {
    if (!workspaceId || (!file && !documentId)) return
    setSummaryOpen(true)
    setSummaryLoading(true)
    setSummaryError(null)
    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, fileName: file, documentId }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Failed to summarize document")
      }
      setSummaryData(data)
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : "Failed to summarize document")
    } finally {
      setSummaryLoading(false)
    }
  }

  const highlightedChunkIndex = currentPageChunks.findIndex(
    (c) => highlightedSnippet && c.content.includes(highlightedSnippet),
  )

  return (
    <div className={cn("flex h-[100dvh] flex-col bg-[#111623] min-w-0", className)}>
      <header className="flex h-12 items-center justify-between shrink-0 border-b border-white/[0.08] bg-[#121826] px-4 gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText size={18} className="text-[#3b82f6] shrink-0" />
          <div className="flex flex-col leading-none min-w-0">
            <div className="text-sm font-semibold text-white truncate">{displayFile}</div>
            <div className="flex items-center gap-1 text-xs text-[#94A3B8]">
              <span aria-hidden="true">•</span>
              <span>Page {page}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSummarize}
            disabled={!workspaceId || (!file && !documentId) || summaryLoading}
            className="text-xs border-blue-500/30 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20 hover:text-white px-2.5"
          >
            {summaryLoading ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <Sparkles size={14} className="mr-1.5" />}
            Summarize
          </Button>
          {allDocuments && allDocuments.length > 1 && (
            <select
              value={selectedDocumentId || documentId || ""}
              onChange={(e) => handleDocumentSelect(e.target.value)}
              className="text-xs border border-white/15 bg-[#0f1420] text-[#A1A1AA] px-2 py-1.5 rounded-lg focus:border-[#3b82f6] outline-none max-w-[140px]"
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

      <div className="flex-1 flex items-start justify-center bg-[#0c1018]/60 p-5 overflow-hidden">
        <div className="w-full max-w-[420px] xl:max-w-[440px] [perspective:1200px]">
          <div className="mb-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search in page..."
                className="w-full rounded-lg border border-white/10 bg-[#0f1522]/90 py-2 pl-8 pr-16 text-xs text-[#E2E8F0] placeholder-[#64748B] outline-none focus:border-blue-500/50"
              />
              {searchQuery && (
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  <span className="text-[10px] text-[#94A3B8]">{visibleChunks.length}</span>
                  <button
                    onClick={() => setSearchQuery("")}
                    className="text-[#64748B] hover:text-white"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>

          <AnimatePresence>
            {summaryOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                className="mb-3 rounded-xl border border-white/10 bg-[#121a2a]/90 backdrop-blur-xl p-4 shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
                      <Sparkles size={13} /> AI Summary
                    </div>
                    <div className="text-[11px] text-[#94A3B8] mt-1">{summaryData?.fileName || displayFile}</div>
                  </div>
                  <button onClick={() => setSummaryOpen(false)} className="text-[#94A3B8] hover:text-white">
                    <X size={15} />
                  </button>
                </div>
                {summaryLoading && (
                  <div className="mt-3 flex items-center gap-2 text-sm text-[#A1A1AA]">
                    <Loader2 size={15} className="animate-spin text-blue-400" />
                    Generating executive summary...
                  </div>
                )}
                {summaryError && !summaryLoading && (
                  <div className="mt-3 text-sm text-red-300">{summaryError}</div>
                )}
                {summaryData && !summaryLoading && (
                  <div className="mt-3 space-y-3">
                    <div>
                      <div className="text-[11px] font-semibold text-[#CBD5E1] mb-1">Executive Summary</div>
                      <p className="text-sm leading-6 text-[#E2E8F0]">{summaryData.summary}</p>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-[#CBD5E1] mb-1">Key Takeaways</div>
                      <ul className="space-y-1.5">
                        {summaryData.keyPoints.map((point, i) => (
                          <li key={i} className="flex gap-2 text-sm text-[#CBD5E1]">
                            <span className="text-blue-400 mt-0.5">•</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            onMouseMove={handlePaperMouseMove}
            onMouseLeave={handlePaperMouseLeave}
            style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
            className="relative"
          >
            <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-xl bg-white/5 border border-white/5" />
            <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-xl bg-white/8 border border-white/5" />
            <AnimatePresence mode="wait">
              <motion.div
                key={`${documentId ?? file}-${page}-${highlightedSnippet ?? "none"}`}
                initial={{ opacity: 0, x: 18, rotateY: -6 }}
                animate={{ opacity: 1, x: 0, rotateY: 0 }}
                exit={{ opacity: 0, x: -18, rotateY: 6 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
                className="relative w-full bg-white text-slate-900 rounded-xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7),0_0_0_1px_rgba(255,255,255,0.1)] mx-auto my-1 min-h-[520px] max-h-[calc(100dvh-140px)] overflow-hidden flex flex-col border border-slate-200/80"
              >
                <div className="px-6 py-5 border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100 shadow-sm">
                      <FileText size={16} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{docTitle}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1">
                        <span>Document preview</span>
                        <span aria-hidden="true">•</span>
                        <span>Page {page} of {totalPages}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div ref={pageRef} className="flex-1 overflow-y-auto px-6 py-5 bg-[linear-gradient(180deg,#ffffff_0%,#fbfdff_100%)]">
                  {visibleChunks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                      <FileText size={32} className="mb-2 opacity-40" />
                      <div className="text-sm">{normalizedQuery ? "No matches on this page" : "No content on this page"}</div>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {visibleChunks.map((chunk, idx) => {
                        const isHighlighted = Boolean(
                          highlightedSnippet && chunk.content.includes(highlightedSnippet),
                        )
                        const blocks = renderFormattedContent(chunk.content, isHighlighted ? highlightedSnippet : null)
                        return (
                          <div key={idx} className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                                Page {chunk.page_number}
                              </div>
                              {isHighlighted && (
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
                                  Cited source
                                </span>
                              )}
                            </div>

                            <div className="space-y-3">
                              {blocks.map((block, bIdx) => {
                                if (block.type === "heading") {
                                  return (
                                    <h3 key={bIdx} className="text-base font-bold text-slate-900 tracking-tight">
                                      <HighlightedText text={block.text} query={searchQuery} />
                                    </h3>
                                  )
                                }
                                if (block.type === "highlight") {
                                  return (
                                    <motion.div
                                      key={bIdx}
                                      initial={{ backgroundColor: "rgba(219,234,254,0.4)" }}
                                      animate={{ backgroundColor: "rgba(219,234,254,0.9)" }}
                                      transition={{ duration: 0.6 }}
                                      className="border-l-4 border-blue-600 px-3.5 py-2.5 rounded-r-lg text-slate-950 font-medium shadow-sm"
                                    >
                                      <p className="text-[13px] leading-7"><HighlightedText text={block.text} query={searchQuery} /></p>
                                    </motion.div>
                                  )
                                }
                                if (block.type === "bullet") {
                                  return (
                                    <div key={bIdx} className="flex gap-2.5 text-[13px] leading-7 text-slate-700">
                                      <span className="mt-[2px] text-blue-600 font-bold">•</span>
                                      <p className="flex-1"><HighlightedText text={block.text} query={searchQuery} /></p>
                                    </div>
                                  )
                                }
                                return (
                                  <p key={bIdx} className="text-[13px] leading-7 text-slate-700">
                                    <HighlightedText text={block.text} query={searchQuery} />
                                  </p>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
