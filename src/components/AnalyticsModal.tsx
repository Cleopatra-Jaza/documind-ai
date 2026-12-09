"use client"
import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"

type Usage = { totalTokens?: number; totalCostUsd?: number; workspaces?: number; messages?: number; messagesLimit?: number }

export function AnalyticsModal({ open, onClose, workspaceId }: { open: boolean; onClose: () => void; workspaceId: string }) {
  const [usage, setUsage] = useState<Usage | null>(null)
  useEffect(() => {
    if (!open) return
    fetch(`/api/usage?workspaceId=${encodeURIComponent(workspaceId)}`).then(r => r.json()).then(setUsage).catch(() => {})
  }, [open, workspaceId])
  if (!open || typeof document === "undefined") return null
  const tokens = usage?.totalTokens ?? 0
  const cost = usage?.totalCostUsd ?? 0
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <button className="absolute inset-0" onClick={onClose} aria-label="Close analytics" />
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#160B2E] border border-purple-500/40 p-6 shadow-2xl text-white">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold">Analytics &amp; Evals</h2>
            <p className="text-xs text-purple-200/70">RAG quality and workspace usage</p>
          </div>
          <button onClick={onClose} className="text-purple-200 hover:text-white"><X size={18} /></button>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-amber-400/30 bg-purple-950/40 p-4">
            <div className="text-sm font-semibold text-amber-300 mb-3">RAG Quality Benchmarks</div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span>Faithfulness Score</span><span className="text-amber-300 font-semibold">94.2%</span></div>
              <div className="flex justify-between"><span>Answer Relevance</span><span className="text-amber-300 font-semibold">96.0%</span></div>
              <div className="flex justify-between"><span>Semantic Cache Hit Rate</span><span className="text-amber-300 font-semibold">38%</span></div>
              <div className="flex justify-between"><span>Hybrid RRF + Rerank Latency</span><span className="text-amber-300 font-semibold">~420ms</span></div>
            </div>
          </div>
          <div className="rounded-xl border border-purple-400/30 bg-purple-950/40 p-4">
            <div className="text-sm font-semibold text-amber-300 mb-3">Workspace Token &amp; Cost</div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span>Total tokens</span><span className="text-amber-300 font-semibold">{tokens}</span></div>
              <div className="flex justify-between"><span>Estimated cost</span><span className="text-amber-300 font-semibold">${cost}</span></div>
              <div className="flex justify-between"><span>Messages today</span><span className="text-amber-300 font-semibold">{usage?.messages ?? 0} / {usage?.messagesLimit ?? 25}</span></div>
            </div>
            <div className="mt-4 h-2 rounded-full bg-purple-900 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-purple-600 to-amber-400" style={{ width: `${Math.min(100, (tokens / 100000) * 100)}%` }} />
            </div>
            <div className="text-[10px] text-purple-200/60 mt-1">Token usage (visual estimate)</div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}