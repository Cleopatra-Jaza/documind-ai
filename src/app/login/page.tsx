"use client"

import { useCallback, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  const getSupabase = useCallback(() => createClient(), [])

  const handleSignIn = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      setLoading(true)
      setError("")
      const supabase = getSupabase()
      const { error: err } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (err) {
        setError(err.message)
        setLoading(false)
        return
      }
      router.push("/chat")
      router.refresh()
    },
    [email, password, router, getSupabase]
  )

  const handleDemo = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/demo", { method: "POST" })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Demo session failed")
      }
      router.push("/chat")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo failed")
      setLoading(false)
    }
  }, [router])

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#0B0716] px-4 py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="aurora-orb absolute -top-24 left-[10%] h-80 w-80 rounded-full bg-purple-600/25 blur-[120px]" />
        <div className="aurora-orb-delay absolute top-[20%] right-[12%] h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="aurora-orb absolute bottom-[-60px] left-[35%] h-72 w-72 rounded-full bg-yellow-400/15 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.16),transparent_55%)]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 220, damping: 24 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="absolute -inset-1 rounded-[28px] bg-gradient-to-r from-purple-600/20 via-violet-500/10 to-amber-400/20 blur-2xl" />
        <Card className="relative w-full border border-white/[0.1] bg-[#111625]/75 backdrop-blur-2xl shadow-[0_20px_80px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)] rounded-2xl">
          <CardHeader className="text-center pb-2">
            <div className="flex items-center justify-center gap-3 mb-3">
              <motion.div
                animate={{ y: [-2, 2, -2], rotate: [0, 2, 0, -2, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                className="relative"
              >
                <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-purple-600/40 via-violet-500/30 to-amber-400/30 blur-md" />
                <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#1a2340] to-[#0f1524] text-[#a855f7] ring-1 ring-white/15 shadow-[0_8px_20px_rgba(168,85,247,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="13" height="14" rx="2" ry="2" />
                    <path d="M18 3v4" />
                    <path d="M7 10h6" />
                    <path d="M7 13h4" />
                    <path d="M17 15l2 2" />
                  </svg>
                </div>
              </motion.div>
              <span className="text-xl font-bold tracking-tight text-white">DocuMind AI</span>
            </div>
            <CardTitle className="text-2xl font-bold text-white tracking-tight">Instant HR & Product Q&A</CardTitle>
            <CardDescription className="text-[#94A3B8] mt-1">
              Query your HR policies and product docs with AI. Sign in or launch a live demo in one click.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            <form onSubmit={handleSignIn} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="email"
                  placeholder="Work email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                  className="bg-[#0f1522] border-white/10 text-white placeholder:text-slate-500"
                />
                <Input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="bg-[#0f1522] border-white/10 text-white placeholder:text-slate-500"
                />
              </div>
              <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 text-white font-medium shadow-lg shadow-purple-600/25"
                >
                  {loading ? "Signing in..." : "Sign in to workspace"}
                </Button>
              </motion.div>
              {error && (
                <p className="text-xs text-red-400 text-center">{error}</p>
              )}
            </form>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 border-t border-white/10 pt-4">
            <div className="flex items-center gap-3 w-full">
              <span className="h-px flex-1 bg-white/10" />
              <span className="text-xs font-medium text-[#94A3B8] whitespace-nowrap">
                Or skip setup entirely
              </span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <motion.div whileHover={{ scale: 1.01, y: -1 }} whileTap={{ scale: 0.99 }} className="w-full">
                <Button
                  onClick={handleDemo}
                  disabled={loading}
                  className="w-full py-5 rounded-xl bg-gradient-to-b from-purple-600 to-violet-700 text-white font-semibold shadow-[0_0_28px_rgba(168,85,247,0.45)] hover:shadow-[0_0_40px_rgba(168,85,247,0.65)] hover:from-purple-500 hover:to-violet-600 transition-all"
                >
                  1-Click Try Live Demo
                </Button>
            </motion.div>
            <p className="text-[11px] text-[#64748B] text-center">No setup. Explore a live workspace instantly.</p>
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  )
}
