"use client"

import { useCallback, useState } from "react"
import { useRouter } from "next/navigation"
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
      router.push("/")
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
      router.push("/")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo failed")
      setLoading(false)
    }
  }, [router])

  return (
    <div className="flex h-[100dvh] items-center justify-center bg-[#0f1117] px-4">
      <Card className="w-full max-w-md border border-white/10 bg-[#161922] shadow-2xl">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f1117] text-[#3b82f6]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="13" height="14" rx="2" ry="2" />
                <path d="M18 3v4" />
                <path d="M7 10h6" />
                <path d="M7 13h4" />
                <path d="M17 15l2 2" />
              </svg>
            </div>
            <span className="text-xl font-bold tracking-tight text-white">DocuMind AI</span>
          </div>
          <CardTitle className="text-2xl font-bold text-white">Instant HR & Product Q&A</CardTitle>
          <CardDescription>
            Query your HR policies and product docs with AI. Sign in or launch a live demo in one click.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleSignIn} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="email"
                placeholder="Work email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-[#3b82f6] text-[#0f1117] hover:bg-[#3b82f6]/90 font-medium"
            >
              Sign in to workspace
            </Button>
            {error && (
              <p className="text-xs text-destructive text-center">{error}</p>
            )}
          </form>
        </CardContent>
        <CardFooter className="flex flex-col gap-3 border-t border-white/10">
          <div className="relative flex items-center">
            <span className="absolute inset-0 flex items-center w-full border-t border-white/10" />
            <span className="relative px-4 text-xs font-medium text-[#94A3B8]">
              Or skip setup entirely
            </span>
          </div>
          <Button
            onClick={handleDemo}
            disabled={loading}
            className="w-full py-4 rounded-xl bg-gradient-to-b from-[#3b82f6] to-[#2563eb] text-white font-semibold shadow-[0_0_24px_rgba(59,130,246,0.55)] hover:shadow-[0_0_36px_rgba(59,130,246,0.75)] hover:from-[#3b82f6] hover:to-[#1d4ed8] transition-all"
          >
            1-Click Try Live Demo
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
