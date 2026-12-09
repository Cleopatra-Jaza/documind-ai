"use client"

import { useRouter } from "next/navigation"
import { Sparkles, FileText, Shield, Clock, Globe, BarChart3, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion"
import { useRef, useState } from "react"
export default function HomePage() {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const [demoLoading, setDemoLoading] = useState(false)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 60, damping: 20 })
  const sy = useSpring(my, { stiffness: 60, damping: 20 })
  const [imgError, setImgError] = useState(false)

  const handleMove = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    mx.set(px * 40)
    my.set(py * 40)
  }

  const orbX = useTransform(sx, (v) => v * 0.6)
  const orbY = useTransform(sy, (v) => v * 0.6)
  const handleDemo = async () => {
    setDemoLoading(true)
    try {
      const res = await fetch("/api/demo", { method: "POST" })
      if (!res.ok) throw new Error("demo failed")
      router.push("/chat")
      router.refresh()
    } catch {
      router.push("/login")
    } finally {
      setDemoLoading(false)
    }
  }
  const tiltX = useTransform(sy, (v) => -v * 0.4)
  const tiltY = useTransform(sx, (v) => v * 0.4)

  const features = [
    { icon: <Sparkles size={20} color="#fbbf24" />, title: "Hybrid Search + Reranking", desc: "pgvector cosine + tsvector RRF with Cohere rerank-v3.5 for precise, relevant answers." },
    { icon: <FileText size={20} color="#fbbf24" />, title: "Page-Level Citations", desc: "Clickable citation badges jump directly to the highlighted passage in the document viewer." },
    { icon: <Clock size={20} color="#fbbf24" />, title: "Async Background Ingestion", desc: "Large PDFs process via Inngest background jobs—no serverless timeouts." },
    { icon: <Shield size={20} color="#fbbf24" />, title: "Multi-Tenant RBAC", desc: "Role-based access (admin/editor/viewer) with full audit logging for every action." },
    { icon: <Globe size={20} color="#fbbf24" />, title: "OCR & Complex Tables", desc: "LlamaParse extracts scanned PDFs and tables with automatic Gemini fallback." },
    { icon: <BarChart3 size={20} color="#fbbf24" />, title: "Token & Cost Tracking", desc: "Per-workspace token usage and estimated cost observability via /api/usage." },
  ]

  return (
    <div ref={containerRef} onMouseMove={handleMove} className="flex h-[100dvh] flex-col bg-[#0E0620] text-slate-100 scroll-smooth" style={{ perspective: "1200px" }}>
      <header className="h-14 flex items-center justify-between px-6 shrink-0 border-b border-purple-200/20 relative z-10">
        <div className="flex items-center gap-3">
          <motion.div animate={{ y: [-2, 2, -2], rotate: [0, 2, 0, -2, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} className="relative">
            <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-purple-600/40 via-violet-500/30 to-amber-400/30 blur-md" />
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600/20 to-purple-800/40 text-purple-500 ring-1 ring-purple-200/40 shadow-[0_8px_20px_rgba(168,85,247,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
              {LOGO}
            </div>
          </motion.div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-200">
            <a href="#features" className="hover:text-purple-400 transition-colors">Features</a>
            <a href="#architecture" className="hover:text-purple-400 transition-colors">Architecture</a>
            <a href="#live-demo" className="hover:text-purple-400 transition-colors">Live Demo</a>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.push("/login")} className="border-purple-200/40 text-purple-900 hover:bg-purple-50 hover:border-purple-300">Sign In</Button>
          <Button onClick={() => router.push("/chat")} className="bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 text-white font-semibold px-6 py-2 shadow-lg shadow-purple-600/25">Launch Chat Workspace</Button>
        </div>
      </header>

      <main className="flex-1 relative overflow-hidden px-6 py-12">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ perspective: "1200px" }}>
          <motion.div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(180deg, #0E0620 0%, #160A33 100%)",
              transformStyle: "preserve-3d",
            }}
          />
          {/* 3D grid floor */}
          <motion.div
            className="absolute inset-x-0 bottom-0 h-[60%]"
            style={{
              background: "linear-gradient(rgba(168,85,247,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.25) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
              transform: "rotateX(65deg) translateZ(-200px)",
              transformOrigin: "center bottom",
              opacity: 0.6,
            }}
          />
          {/* orbs */}
          <motion.div style={{ x: orbX, y: orbY }} className="absolute -top-24 -left-16 h-80 w-80 rounded-full blur-[120px] bg-purple-600/40" />
          <motion.div style={{ x: useTransform(sx, (v) => -v * 0.5), y: useTransform(sy, (v) => -v * 0.5) }} className="absolute top-1/3 right-[10%] h-96 w-96 rounded-full blur-[120px] bg-amber-400/25" />
          <motion.div style={{ x: useTransform(sx, (v) => v * 0.3), y: useTransform(sy, (v) => v * 0.3) }} className="absolute bottom-[-80px] right-[-40px] h-80 w-80 rounded-full blur-[120px] bg-[#9333EA]/30" />
        </div>

        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-8 items-center relative z-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-purple-200/40 bg-purple-600/10 text-purple-500 text-xs font-medium w-fit">
              <Sparkles size={14} /> DocuMind AI
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-tight text-white">
              Chat with Your Team&apos;s Documents{" "}
              <span className="text-transparent bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-400 bg-clip-text">
                Grounded with Page-Level Citations
              </span>
            </h1>
            <p className="text-lg text-slate-300 max-w-xl">
              Upload your HR policies, product docs, and CSVs. Ask questions and get grounded answers with clickable citations.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 mt-8">
              <Button onClick={() => router.push("/chat")} className="bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 text-white font-semibold px-8 py-4 shadow-lg shadow-purple-600/25">
                Launch Chat Workspace <ArrowRight size={18} />
              </Button>
              <Button variant="outline" onClick={() => router.push("/login")} className="border-purple-200/40 text-purple-900 hover:bg-purple-50 hover:border-purple-300 px-8 py-4">
                Sign In
              </Button>
            </div>
          </motion.div>

          <motion.div style={{ rotateX: tiltX, rotateY: tiltY, transformStyle: "preserve-3d" }} className="relative flex items-center justify-center">
            <motion.div
              animate={{ y: [-14, 14, -14], rotateY: [-8, 8, -8], rotateZ: [-2, 2, -2] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="relative"
              style={{ transformStyle: "preserve-3d" }}
            >
              <div className="absolute -inset-6 rounded-full blur-[60px] bg-amber-400/25 shadow-[0_0_80px_rgba(250,204,21,0.35)]" />
              {!imgError ? (
                <img src="/ai-agent-3d.png" alt="AI agent" onError={() => setImgError(true)} className="relative h-64 w-64 object-contain drop-shadow-[0_0_40px_rgba(250,204,21,0.4)]" />
              ) : (
                <svg width="256" height="256" viewBox="0 0 256 256" className="relative drop-shadow-[0_0_40px_rgba(250,204,21,0.4)]">
                  <defs>
                    <radialGradient id="g" cx="50%" cy="40%">
                      <stop offset="0%" stopColor="#FACC15" />
                      <stop offset="100%" stopColor="#9333EA" />
                    </radialGradient>
                  </defs>
                  <circle cx="128" cy="128" r="96" fill="url(#g)" />
                  <rect x="80" y="90" width="96" height="70" rx="16" fill="#1A0E33" />
                  <circle cx="108" cy="120" r="10" fill="#FACC15" />
                  <circle cx="148" cy="120" r="10" fill="#FACC15" />
                </svg>
              )}
              {/* floating badges */}
              <motion.div animate={{ y: [-6, 6, -6] }} transition={{ duration: 4, repeat: Infinity }} className="absolute -top-4 -right-6 px-2 py-1 rounded-full bg-purple-600/80 text-xs text-white shadow-lg">Page 4</motion.div>
              <motion.div animate={{ y: [6, -6, 6] }} transition={{ duration: 5, repeat: Infinity }} className="absolute -bottom-4 -left-6 px-2 py-1 rounded-full bg-amber-400/80 text-xs text-black shadow-lg">Cited</motion.div>
            </motion.div>
          </motion.div>
        </div>
      </main>

      <section id="features" className="py-20 px-6 relative z-10">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-12">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-purple-200/40 bg-purple-600/10 text-purple-500 text-xs font-medium">
              <Sparkles size={14} /> Features
            </div>
            <div className="text-xs text-slate-500">Built for teams that trust their data</div>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((feature, idx) => (
              <motion.div key={feature.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.1 }} className="group relative rounded-2xl border border-white/[0.08] bg-white/5 backdrop-blur-sm p-6 hover:border-purple-600/30 hover:shadow-lg hover:shadow-purple-600/10 transition-all">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-600/10 text-purple-600 mb-4 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                  {feature.icon}
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">{feature.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="architecture" className="py-20 px-6 relative z-10">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-purple-200/40 bg-purple-600/10 text-purple-500 text-xs font-medium w-fit mb-6">
            <Sparkles size={14} /> Architecture
          </div>
          <div className="grid md:grid-cols-4 gap-4">
            {[
              { t: "Inngest Async Ingestion & LlamaParse OCR", c: "bg-purple-600" },
              { t: "pgvector + FTS Hybrid RRF Search", c: "bg-amber-400" },
              { t: "Cohere Rerank-v3.5 + Semantic Cache", c: "bg-purple-600" },
              { t: "Gemini 2.5 Flash Streaming with Page Citations", c: "bg-amber-400" },
            ].map((s, i) => (
              <div key={i} className={`rounded-2xl p-5 text-white ${s.c} shadow-lg`}>
                <div className="text-xs font-semibold mb-1">Stage {i + 1}</div>
                <div className="text-sm font-medium">{s.t}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="live-demo" className="py-20 px-6 relative z-10">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative rounded-2xl border border-white/[0.08] bg-gradient-to-br from-purple-600/10 to-violet-500/10 backdrop-blur-sm p-8 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5)]">
            <div className="flex flex-col items-center text-center">
              <div className="flex items-center gap-2 text-purple-500 mb-4">
                <Sparkles size={16} />
                <span className="font-semibold text-slate-900 dark:text-white">1-Click Demo</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Try DocuMind in Seconds</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-6">No signup required. Launch a live workspace seeded with HR policy documents.</p>
              <Button onClick={handleDemo} disabled={demoLoading} className="bg-purple-600 hover:bg-purple-500 text-white font-semibold px-8 py-3 shadow-lg shadow-purple-600/25">
                {demoLoading ? "Launching..." : "Launch Live Demo"} <ArrowRight size={18} />
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <footer className="py-12 px-6 border-t border-purple-200/20 relative z-10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600/20 text-purple-600">{LOGO}</div>
            <div className="flex flex-col">
              <div className="text-sm font-semibold text-purple-900 dark:text-white">DocuMind AI</div>
              <div className="text-xs text-slate-600 dark:text-[#94A3B8]">RAG Document Intelligence</div>
            </div>
          </div>
          <div className="flex gap-8 text-xs text-slate-600 dark:text-slate-400">
            <a href="/chat" className="hover:text-purple-400 transition-colors">Open Chat Workspace</a>
            <a href="/login" className="hover:text-purple-400 transition-colors">Sign In</a>
            <a href="#" className="hover:text-purple-400 transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  )
}

const LOGO = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="13" height="14" rx="2" ry="2" />
    <path d="M18 3v4" />
    <path d="M7 10h6" />
    <path d="M7 13h4" />
    <path d="M17 15l2 2" />
  </svg>
)
