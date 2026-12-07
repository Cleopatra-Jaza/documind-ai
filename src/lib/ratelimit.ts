import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

const RATELIMIT_MAX = 10
const RATELIMIT_WINDOW = "60 s"

interface RateLimitResult {
  success: boolean
  limit?: number
  remaining?: number
  reset?: number
}

const noopRateLimit: RateLimitResult = { success: true }

let ratelimit: Ratelimit | null = null

try {
  const hasUpstashConfig =
    Boolean(process.env.UPSTASH_REDIS_REST_URL) &&
    Boolean(process.env.UPSTASH_REDIS_REST_TOKEN)

  if (hasUpstashConfig) {
    ratelimit = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(RATELIMIT_MAX, RATELIMIT_WINDOW),
    })
  }
} catch {
  // Upstash client construction failed; fall through to no-op below.
  ratelimit = null
}

export async function rateLimit(key: string): Promise<RateLimitResult> {
  if (!ratelimit) {
    return noopRateLimit
  }

  try {
    return await ratelimit.limit(key)
  } catch {
    // Redis request failed; fail open so traffic is not blocked.
    return noopRateLimit
  }
}

export { ratelimit }
