"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, FileText, RefreshCw } from "lucide-react"
import { Document, Page, pdfjs } from "react-pdf"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

if (typeof window !== "undefined") {
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@6.5.438/legacy/build/pdf.worker.mjs`
}

interface DocumentViewerProps {
  file: string
  page: number
  documentId: string | null
  highlightedSnippet: string | null
  onPageChange: (page: number) => void
}

export function DocumentViewer({
  file,
  page,
  documentId,
  highlightedSnippet,
  onPageChange,
}: DocumentViewerProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const pageRef = useRef<HTMLDivElement>(null)

  // Fetch signed URL from Supabase storage
  useEffect(() => {
    let mounted = true

    if (!documentId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPdfUrl(null)
      setLoading(false)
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
  }, [documentId])

  // Highlight snippet in the PDF text layer
  useEffect(() => {
    if (!highlightedSnippet || !pageRef.current) return
    const container = pageRef.current
    const textLayer = container.querySelector(".textLayer")
    if (!textLayer) return

    const walker = document.createTreeWalker(textLayer, NodeFilter.SHOW_TEXT)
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
      const el = document.createElement("mark")
      el.className = "bg-blue-500/25 ring-2 ring-blue-500 rounded"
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
      const target = Math.min(Math.max(next, 1), numPages ?? 1)
      onPageChange(target)
    },
    [numPages, onPageChange],
  )

  if (!pdfUrl) {
    return (
      <div className="flex h-[100dvh] flex-col bg-[#0f1117] min-w-0">
        <header className="flex h-12 items-center justify-between shrink-0 border-b border-white/10 bg-[#161922] px-4">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-[#3b82f6]" />
            <div className="flex flex-col leading-none">
              <div className="text-sm font-semibold text-white">{file}</div>
              <div className="flex items-center gap-1 text-xs text-[#94A3B8]">
                <span aria-hidden="true">•</span>
                <span>Page {page}</span>
              </div>
            </div>
          </div>
        </header>
        <div className="flex-1 items-center justify-center bg-[#0f1117]/30">
          {loading ? (
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
              <span className="text-sm text-[#A1A1AA]">Loading document…</span>
            </div>
          ) : (
            <div className="text-sm text-[#94A3B8]">No document selected.</div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-[#0f1117] min-w-0">
      <header className="flex h-12 items-center justify-between shrink-0 border-b border-white/10 bg-[#161922] px-4">
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-[#3b82f6]" />
          <div className="flex flex-col leading-none">
            <div className="text-sm font-semibold text-white">{file}</div>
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
            disabled={numPages ? page >= numPages : false}
            onClick={() => goToPage(page + 1)}
            className="text-xs border-white/20 text-[#94A3B8] hover:text-white disabled:opacity-40 disabled:pointer-events-none px-2.5"
          >
            <ChevronRight size={16} />
          </Button>
          <span className="text-xs text-[#A1A1AA]">{numPages ? `${page} of ${numPages}` : page}</span>
          <Button variant="ghost" size="icon-sm" className="size-8 text-[#94A3B8] hover:text-white" aria-label="Refresh document">
            <RefreshCw size={16} />
          </Button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto border-l border-white/10 bg-[#0f1117]/30 p-6">
        <Card className="max-w-3xl border border-white/10 bg-[#161922] shadow-lg">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-white">{file}</CardTitle>
            <CardDescription className="text-xs text-[#94A3B8]">
              Page {page} of {numPages ?? 1}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="flex justify-center min-h-[calc(100dvh-140px)]">
              <div ref={pageRef} className="w-full max-w-[800px]">
                <Document
                  file={pdfUrl}
                  loading="lazy"
                  onLoadSuccess={onDocumentLoadSuccess}
                  onLoadError={() => setLoading(false)}
                >
                  <Page
                    pageNumber={page}
                    width={1}
                    className="border border-white/10 rounded-lg shadow-md bg-[#0f1117]"
                    renderTextLayer
                    renderAnnotationLayer
                  />
                </Document>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
