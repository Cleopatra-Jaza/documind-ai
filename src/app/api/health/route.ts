import { createServiceRoleClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"

const startedAt = Date.now()
const ms = (start: number) => Math.round(performance.now() - start)

export async function GET() {
  const totalStart = performance.now()
  const checks: Record<string, { ok: boolean; latencyMs: number; error?: string }> = {}

  const dbStart = performance.now()
  try {
    const admin = createServiceRoleClient()
    const { error } = await admin.from("workspaces").select("id").limit(1)
    if (error) throw error
    checks.database = { ok: true, latencyMs: ms(dbStart) }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    checks.database = { ok: false, latencyMs: ms(dbStart), error: message }
    logger.warn({ route: "/api/health", check: "database", err: message, latencyMs: checks.database.latencyMs }, "health check failed")
  }

  const ok = Object.values(checks).every((c) => c.ok)
  const body = {
    status: ok ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    responseLatencyMs: ms(totalStart),
    checks,
  }

  if (!ok) {
    logger.warn({ route: "/api/health", status: body.status, responseLatencyMs: body.responseLatencyMs }, "health degraded")
  }

  return Response.json(body, { status: ok ? 200 : 503 })
}
