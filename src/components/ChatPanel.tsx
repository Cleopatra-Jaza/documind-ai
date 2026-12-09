"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { CheckCircle2, Copy, Download, ExternalLink, Mic, MicOff, Paperclip, Send, Share2, Square, Volume2, X } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "sonner"

export interface ChatMessage {
  id: string
  role: "user" | "assistant"
  text: string
  citations?: { documentId?: string; file?: string; fileName?: string; page?: number; pageNumber?: number; snippet?: string }[]
  suggestions?: string[]
}

type ProcessingStep = "uploading" | "reading" | "processing" | "ready"

const STEP_LABELS: Record<ProcessingStep, string> = {
  uploading: "Uploading document…",
  reading: "Reading pages…",
  processing: "Processing AI Memory…",
  ready: "Ready",
}

const STEP_PROGRESS: Record<ProcessingStep, number> = {
  uploading: 25,
  reading: 50,
  processing: 75,
  ready: 100,
}

const META_MARKER = "__DOCUMIND_META__"

interface SpeechRecognitionResultItem {
  transcript: string
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionResultItem
  length: number
  isFinal: boolean
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResult[]
  resultIndex: number
}

interface SpeechRecognition extends EventTarget {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

interface SpeechRecognitionCtor {
  new (): SpeechRecognition
}

const SpeechRecognitionGlobal = (typeof window !== "undefined" &&
  (window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor })) as {
  SpeechRecognition?: SpeechRecognitionCtor
  webkitSpeechRecognition?: SpeechRecognitionCtor
}

interface ChatPanelProps {
  workspace: { id: string; name: string; file: string; page: number }
  messages: ChatMessage[]
  onUserMessage: (message: ChatMessage) => void
  onAssistantMessage: (message: ChatMessage) => void
  onCitation: (file: string, page: number, documentId: string, snippet: string) => void
  onUsageRefresh: () => void
  onImport?: (payload: { type: "file"; file: File } | { type: "url"; url: string }) => Promise<void>
  processing: { shown: boolean; step: ProcessingStep | null }
  onToggleProcessing: () => void
  bannerDismissed: boolean
  onDismissBanner: () => void
  compareDocIds?: string[]
  activeSessionId?: string | null
  theme?: "dark" | "light"
  className?: string
}

export function ChatPanel({
  workspace,
  messages,
  onUserMessage,
  onAssistantMessage,
  onCitation,
  onUsageRefresh,
  onImport,
  processing,
  onToggleProcessing,
  bannerDismissed,
  onDismissBanner,
  compareDocIds = [],
  activeSessionId = null,
  theme = "dark",
  className,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const scrollToBottom = useCallback(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  const [draft, setDraft] = useState("")
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState("")
  const [listening, setListening] = useState(false)
  const [voiceError, setVoiceError] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)
  const voiceBaseRef = useRef("")
  const recognitionRef = useRef<SpeechRecognition | null>(null)

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.()
      } catch {
        // ignore
      }
    }
  }, [])

  const handleToggleVoice = useCallback(() => {
    const SpeechRecognition =
      typeof window !== "undefined" &&
      (SpeechRecognitionGlobal.SpeechRecognition || SpeechRecognitionGlobal.webkitSpeechRecognition)

    if (!SpeechRecognition) {
      setVoiceError("Voice input requires Chrome or Edge browser with microphone permission.")
      toast.error("Voice input is not supported in this browser. Please use Chrome or Edge.")
      return
    }

    if (listening) {
      try {
        recognitionRef.current?.stop?.()
      } catch {
        // ignore
      }
      setListening(false)
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang = "en-US"
    recognition.interimResults = true
    recognition.continuous = false
    recognitionRef.current = recognition
    voiceBaseRef.current = draft
    setVoiceError("")
    ;(recognition as unknown as { onstart: (() => void) | null }).onstart = () => {
      setListening(true)
      setVoiceError("")
    }

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = ""
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript ?? ""
      }
      const next = transcript.trim()
      if (!next) return
      const base = voiceBaseRef.current.trim()
      setDraft(base ? `${base} ${next}` : next)
    }
    (recognition as unknown as { onerror: (e: { error?: string }) => void }).onerror = (event) => {
      const msg = event?.error === "not-allowed"
        ? "Please allow microphone access in your browser address bar"
        : `Microphone error: ${event?.error ?? "unknown"}`
      setVoiceError(msg)
      toast.error(msg)
      setListening(false)
    }
    recognition.onend = () => {
      setListening(false)
    }

    try {
      recognition.start()
      setListening(true)
    } catch {
      setListening(false)
      toast.error("Could not start voice input.")
    }
  }, [listening, draft])

  const handleExport = useCallback(() => {
    const lines: string[] = []
    lines.push(`# DocuMind Chat Export`)
    lines.push("")
    lines.push(`Workspace: ${workspace.name}`)
    lines.push(`Exported: ${new Date().toLocaleString()}`)
    lines.push("")
    for (const msg of messages) {
      lines.push(`## ${msg.role === "user" ? "User" : "Assistant"}`)
      lines.push("")
      lines.push(msg.text)
      lines.push("")
      if (msg.citations && msg.citations.length > 0) {
        lines.push("**Sources:**")
        for (const c of msg.citations) {
          const fileName = c.fileName || c.file || "Document"
          const pageNumber = c.pageNumber ?? c.page
          if (pageNumber != null) {
            lines.push(`- Source: ${fileName} (Page ${pageNumber})`)
          }
        }
        lines.push("")
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${workspace.name.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}-chat-export.md`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }, [messages, workspace.name])

  const handleShare = useCallback(async () => {
    if (!activeSessionId) {
      toast.error("Start a chat first to share it.")
      return
    }
    try {
      const res = await fetch("/api/sessions/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: activeSessionId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Share failed")
      await navigator.clipboard.writeText(data.shareUrl)
      toast.success("Public share link copied!")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to share")
    }
  }, [activeSessionId])

  useEffect(() => {
    if (streamText) {
      scrollToBottom()
    }
  }, [streamText, scrollToBottom])

  const handleSend = useCallback(async () => {
    if (!draft.trim() || streaming) return
    const userText = draft
    setDraft("")
    setStreaming(true)
    setStreamText("")

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      text: userText,
    }

    onUserMessage(userMsg)

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMsg],
          workspaceId: workspace.id,
          compareDocumentIds: compareDocIds,
        }),
      })

      if (!res.ok || !res.body) {
        let errMessage = "Failed to send message"
        try {
          const errBody = await res.json()
          errMessage = errBody.error || errMessage
        } catch {
          // ignore parse errors, use default
        }
        setStreaming(false)
        setStreamText("")
        toast.error(errMessage)
        return
      }

      const decoder = new TextDecoder()
      let buffer = ""
      let fullText = ""
      let citations: ChatMessage["citations"] = []
      let suggestions: string[] = []
      const reader = res.body!.getReader()

      while (true) {
        const readResult = await reader.read()
        if (readResult.done) break
        const value = readResult.value
        if (!value) continue
        buffer += decoder.decode(value, { stream: true })

        const markerIdx = buffer.indexOf(META_MARKER)
        if (markerIdx !== -1) {
          fullText = buffer.slice(0, markerIdx)
          const afterMarker = buffer.slice(markerIdx + META_MARKER.length)
          try {
            const meta = JSON.parse(afterMarker)
            if (meta.citations) citations = meta.citations
            if (meta.suggestedQuestions) suggestions = meta.suggestedQuestions
          } catch {
            // marker may be split; keep buffering until stream ends
          }
          setStreamText(fullText)
          // continue reading to drain stream (meta may have arrived fully)
          continue
        }

        fullText = buffer
        setStreamText(fullText)
      }

      // Final marker parse in case marker arrived at the very end/split boundary
      const finalMarkerIdx = buffer.indexOf(META_MARKER)
      if (finalMarkerIdx !== -1) {
        fullText = buffer.slice(0, finalMarkerIdx)
        const afterMarker = buffer.slice(finalMarkerIdx + META_MARKER.length)
        try {
          const meta = JSON.parse(afterMarker)
          if (meta.citations) citations = meta.citations
          if (meta.suggestedQuestions) suggestions = meta.suggestedQuestions
        } catch {}
      } else {
        fullText = buffer
      }

      setStreaming(false)
      setStreamText("")

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        role: "assistant",
        text: fullText || "I couldn't find the answer to that in your uploaded documents.",
        citations,
        suggestions,
      }

      onAssistantMessage(assistantMsg)
      onUsageRefresh()
    } catch (err: unknown) {
      setStreaming(false)
      setStreamText("")
      toast.error(err instanceof Error ? err.message : "Failed to send message")
      console.error(err)
    }
  }, [draft, streaming, messages, workspace.id, onUserMessage, onAssistantMessage, onUsageRefresh, compareDocIds])

  return (
    <div className={cn("flex h-full flex-col bg-white/85 dark:bg-[#1A0E33]/75 min-w-0 font-sans relative", className)}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-purple-600/70 to-transparent" />
      <header className="flex h-12 items-center justify-between shrink-0 border-b border-purple-200/20 bg-white/80 dark:bg-[#121826] px-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <motion.div
              className="absolute -inset-2 rounded-2xl bg-gradient-to-br from-amber-400/30 via-purple-600/30 to-amber-400/30 blur-md"
              animate={{ scale: [1, 1.12, 1], opacity: [0.5, 0.9, 0.5] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            />
            <div className="relative w-14 h-14 rounded-2xl overflow-hidden ring-2 ring-amber-400 shadow-lg shadow-purple-500/30 shrink-0 bg-purple-950">
              <img
                src="/lady-robo-avatar.png"
                alt=""
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="absolute -right-1 -bottom-1 h-3 w-3 rounded-full bg-[#22c55e] border-2 border-[#121826] animate-pulse z-20" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">{workspace.name}</div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="h-2 w-2 rounded-full bg-[#22c55e] animate-pulse" />
              <span className="text-slate-500 dark:text-[#94A3B8]">DocuMind Assistant • Online</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {compareDocIds.length >= 2 && (
            <span className="text-[10px] px-2 py-1 rounded-full bg-amber-400 text-slate-950 font-semibold">
              Comparing {compareDocIds.length} Documents
            </span>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExport}
            className="text-xs border border-purple-200 text-slate-700 hover:text-slate-950 hover:border-purple-300 hover:bg-purple-50 dark:border-white/10 dark:text-[#94A3B8] dark:hover:text-white dark:hover:border-white/20 dark:hover:bg-white/[0.04] px-2 py-1 sm:px-2.5"
          >
            <Download size={14} className="mr-0 sm:mr-1.5" />
            <span className="hidden sm:inline">Export</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleShare}
            className="text-xs bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold px-2 py-1 sm:px-2.5"
          >
            <Share2 size={14} className="mr-0 sm:mr-1.5" />
            <span className="hidden sm:inline">Share</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleProcessing}
            className="border border-purple-400/50 bg-purple-950/60 hover:bg-purple-900 text-purple-100 text-xs font-medium px-2 py-1 sm:px-3 py-1.5 rounded-lg transition"
          >
            {processing.shown ? "Hide status" : "Show status"}
          </Button>
        </div>
      </header>

      {processing.shown && (
        <div className="shrink-0 border-b border-purple-200/20 bg-white/80 dark:bg-[#161922]/60 px-4">
          <div className="flex items-center gap-3 px-1 py-2">
            <span className="text-slate-600 dark:text-[#94A3B8] text-xs">Processing</span>
            <div className="flex-1">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-[#A1A1AA]">{STEP_LABELS[processing.step ?? "ready"]}</span>
                <span className={`text-xs font-medium ${processing.step === "ready" ? "text-[#22c55e]" : "text-[#a855f7]"}`}>
                  {processing.step === "ready" ? "✓ ready" : `${STEP_PROGRESS[processing.step ?? "ready"]}%`}
                </span>
              </div>
              <div className="h-[3px] w-full rounded-full bg-slate-200 dark:bg-[#0f1117] overflow-hidden">
                <div
                  className="h-full bg-[#a855f7] transition-all duration-700 ease-out"
                  style={{ width: `${STEP_PROGRESS[processing.step ?? "ready"]}%` }}
                />
              </div>
            </div>
            {processing.step === "ready" && <CheckCircle2 size={16} className="text-[#22c55e]" />}
          </div>
        </div>
      )}

      {!bannerDismissed && (
        <div className="mx-4 mt-4 shrink-0">
            <Card className={`rounded-2xl border p-4 flex items-center gap-3.5 shadow-lg shadow-black/10 ${theme === "dark" ? "bg-gradient-to-r from-[#242024] via-[#1c2130] to-[#161c2b] border-amber-400/20" : "bg-purple-100/90 border-purple-200"}`}>
            <CardContent className="px-4 py-3">
              <div className="flex gap-3 items-start">
                <div className="relative shrink-0">
                  <div className="absolute -inset-1 rounded-full bg-purple-600/25 blur-md" />
                  <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-purple-600/20 border border-purple-600/40 ring-2 ring-purple-600/25 shadow-[0_0_18px_rgba(168,85,247,0.45)] text-[#a855f7]">
                    <span className="text-amber-400 text-lg">✦</span>
                  </div>
                </div>
                <div className="flex flex-col leading-none pt-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">Hi! I&apos;m DocuMind Assistant.</div>
                  <div className="text-sm text-slate-600 dark:text-[#A1A1AA] mt-1">Ask me anything about your HR Policies.</div>
                </div>
                <Button variant="ghost" size="icon-sm" onClick={onDismissBanner} className="ml-auto size-6 p-0 text-slate-500 hover:text-slate-900 dark:text-[#A1A1AA] dark:hover:text-white">
                  <X size={16} />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-5 mx-auto w-full max-w-[760px]" ref={scrollRef}>
        <AnimatePresence initial={false}>
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.8 }}
              className={cn(
                "mb-6",
                message.role === "user" ? "flex justify-end" : "flex justify-start",
              )}
            >
              {message.role === "user" ? (
                <div className="max-w-[78%] rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 font-medium shadow-md shadow-amber-400/20 px-4 py-3 text-sm leading-relaxed">
                  {renderLines(message.text)}
                </div>
              ) : (
                <div className="max-w-[84%]">
                  <div className={`rounded-2xl border backdrop-blur-sm p-4 shadow-[0_8px_24px_rgba(0,0,0,0.18)] ${theme === "dark" ? "bg-slate-800/90 border-purple-500/30 text-slate-100" : "bg-purple-50 border-purple-200 text-slate-900"}`}>
                    <div className={`text-sm leading-relaxed ${theme === "dark" ? "text-slate-100" : "text-slate-900"}`}>
                      {renderLines(message.text)}
                    </div>
                    <div className="flex items-center gap-2 mt-3 pt-2 border-t border-white/[0.06]">
                      <CopyButton text={message.text} />
                      <SpeakButton text={message.text} />
                    </div>
                  </div>
                  {message.citations && message.citations.length > 0 && message.text !== "I couldn't find the answer to that in your uploaded documents." && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {message.citations
                        .map((citation) => {
                          const fileName = citation.fileName || citation.file || "Document"
                          const pageNumber = citation.pageNumber ?? citation.page ?? null
                          return { ...citation, fileName, pageNumber }
                        })
                        .filter((c) => c.fileName && c.pageNumber != null)
                        .map((citation, idx) => {
                          const fileName = citation.fileName || "Document"
                          const pageNumber = citation.pageNumber ?? 1
                          return (
                            <motion.button
                              key={`${citation.documentId ?? "doc"}-${pageNumber}-${fileName}-${idx}`}
                              whileHover={{ scale: 1.03, y: -1 }}
                              whileTap={{ scale: 0.97 }}
                              transition={{ type: "spring", stiffness: 400, damping: 20 }}
                              onClick={() =>
                                onCitation(
                                  fileName,
                                  pageNumber,
                                  citation.documentId ?? "",
                                  citation.snippet ?? "",
                                )}
                               className="cursor-pointer bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs px-3.5 py-1.5 rounded-lg border border-amber-500 inline-flex items-center gap-1.5"
                            >
                              <span>Source: {fileName} (Page {pageNumber})</span>
                              <ExternalLink size={12} className="opacity-80" />
                            </motion.button>
                          )
                        })}
                    </div>
                  )}
                  {message.suggestions && message.suggestions.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {message.suggestions.map((suggestion) => (
                        <motion.div
                          key={suggestion}
                          whileHover={{ scale: 1.03, y: -1 }}
                          whileTap={{ scale: 0.97 }}
                          transition={{ type: "spring", stiffness: 400, damping: 20 }}
                        >
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDraft(suggestion)}
                            className="text-xs border-purple-600/30 bg-white dark:bg-[#0f1522] text-purple-900 dark:text-[#E4E4E7] hover:text-purple-600 hover:border-purple-600/70 hover:bg-purple-600/15 px-3.5 py-1.5 rounded-xl transition-colors hover:shadow-md hover:shadow-purple-950/20"
                          >
                            <span className="mr-1.5 text-[11px]">✨</span>
                            {suggestion}
                          </Button>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        {streaming && !streamText && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex justify-start"
          >
            <div className="rounded-2xl border border-purple-200/20 bg-white/80 dark:bg-[#161c2a]/90 px-4 py-3 shadow-sm inline-flex flex-col gap-2">
              {[
                "Searching 768-dim hybrid vectors...",
                "Reranking top chunks with Cohere...",
                "Synthesizing cited response...",
              ].map((step, i) => (
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.4 }}
                  className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#94A3B8]"
                >
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  {step}
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
        {streaming && streamText && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex justify-start"
          >
            <div className="max-w-[84%] rounded-2xl border border-purple-200/20 bg-white dark:bg-[#161c2a]/90 p-4 text-sm leading-relaxed text-slate-900 dark:text-[#CBD5E1] shadow-sm">
              {renderLines(streamText)}
              <div className="mt-3 inline-flex items-center gap-1">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full bg-purple-600/70"
                    animate={{ opacity: [0.2, 1, 0.2] }}
                    transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      <footer className="shrink-0 border-t border-purple-200/20 bg-white/80 dark:bg-[#121826] px-4 py-3">
        <div className="flex items-center gap-2 rounded-xl border border-purple-200/20 bg-white dark:bg-[#0f1522] px-3 py-2 focus-within:border-purple-600/60 focus-within:ring-1 focus-within:ring-[#a855f7]/40 shadow-inner shadow-black/20">
          <button
            onClick={() => fileInput.current?.click()}
            disabled={streaming}
            className={cn("text-slate-600 dark:text-[#94A3B8] hover:text-purple-600 transition-colors p-1", streaming && "opacity-50")}
            aria-label="Attach file"
          >
            <Paperclip size={18} />
          </button>
          <button
            type="button"
            onClick={handleToggleVoice}
            disabled={streaming}
            className={cn(
              "relative z-20 cursor-pointer p-1 transition-colors",
              listening ? "bg-red-500 text-white animate-pulse ring-4 ring-red-500/30 rounded-full" : "text-slate-600 dark:text-[#94A3B8] hover:text-purple-600 dark:hover:text-white",
              streaming && "opacity-50"
            )}
            aria-label={listening ? "Stop voice input" : "Start voice input"}
            title={listening ? "Stop recording" : "Voice input"}
          >
            {listening && <span className="absolute -inset-1 rounded-full bg-red-500/20 animate-ping" />}
            {listening ? <MicOff size={18} className="relative z-10" /> : <Mic size={18} />}
          </button>
          {compareDocIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setDraft("Compare key differences across selected documents")}
              className="text-[10px] px-2 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 whitespace-nowrap"
            >
              Compare key differences
            </button>
          )}
          {listening && <span className="text-[10px] font-medium text-red-300 animate-pulse">Listening... Speak now</span>}
          {voiceError && <span className="text-[10px] text-amber-400">{voiceError}</span>}
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv,.json"
            className="hidden"
            onChange={async (e) => {
              const selectedFile = e.target.files?.[0]
              if (!selectedFile || !onImport) return
              try {
                await onImport({ type: "file", file: selectedFile })
              } catch {
                // Error toast shown by Sidebar/DashboardClient
              }
            }}
          />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !streaming) handleSend()
            }}
            disabled={streaming}
            placeholder={listening ? "Listening... Speak your question" : "Ask DocuMind Assistant…"}
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-[#E2E8F0] placeholder-[#64748B] outline-none"
          />
            <Button
              disabled={!draft.trim() || streaming}
              onClick={handleSend}
               className="shrink-0 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-2 text-slate-950 font-semibold shadow-md shadow-amber-400/20 disabled:opacity-50"
            >
              <Send size={16} />
            </Button>
        </div>
      </footer>
    </div>
  )
}

function renderLines(text: string) {
  return text.split("\n").map((line, i) => (
    <div key={i} className="text-sm leading-relaxed">
      {line}
    </div>
  ))
}

const CopyButton = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      onClick={handleCopy}
      className="text-xs text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white transition-colors px-2 py-1 rounded-md"
      title="Copy to clipboard"
    >
      {copied ? (
        <CheckCircle2 size={16} className="text-[#22c55e]" />
      ) : (
        <Copy size={16} />
      )}
    </button>
  )
}

const SpeakButton = ({ text }: { text: string }) => {
  const [speaking, setSpeaking] = useState(false)
  const handleSpeak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    window.speechSynthesis.cancel()
    const clean = text.replace(/[#*_>\[\]\(\)]/g, " ").replace(/Source:\s*/g, "Source ").replace(/\s+/g, " ").trim()
    const utter = new SpeechSynthesisUtterance(clean)
    const voices = window.speechSynthesis.getVoices()
    const preferred = voices.find((v) => /female|zira|samantha|google us english/i.test(v.name))
    if (preferred) utter.voice = preferred
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utter)
  }
  return (
    <button onClick={handleSpeak} className="text-xs text-[#94A3B8] hover:text-amber-400 px-2 py-1 rounded-md" title={speaking ? "Stop reading" : "Read aloud"}>
      {speaking ? <Square size={16} className="text-amber-400" /> : <Volume2 size={16} />}
    </button>
  )
}
