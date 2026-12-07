import pino from "pino"

const isProd = process.env.NODE_ENV === "production"

const redactPaths = [
  "GEMINI_API_KEY",
  "COHERE_API_KEY",
  "UPSTASH_REDIS_REST_TOKEN",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "authorization",
  "headers.authorization",
  "req.headers.authorization",
  "request.headers.authorization",
  "*.authorization",
  "*.GEMINI_API_KEY",
  "*.COHERE_API_KEY",
  "*.UPSTASH_REDIS_REST_TOKEN",
  "*.SUPABASE_SERVICE_ROLE_KEY",
  "*.SUPABASE_ANON_KEY",
  "*.password",
  "*.token",
  "*.apiKey",
]

export const logger = pino({
  level: process.env.LOG_LEVEL || (isProd ? "info" : "debug"),
  redact: {
    paths: redactPaths,
    censor: "[REDACTED]",
  },
  base: {
    service: "documind-ai",
    env: process.env.NODE_ENV || "development",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  ...(isProd
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname",
            singleLine: false,
          },
        },
      }),
})

export function withRequestLogContext(context: Record<string, unknown>) {
  return logger.child(context)
}
