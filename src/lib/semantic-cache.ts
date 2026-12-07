import { Index } from "@upstash/vector"
import { logger } from "@/lib/logger"

const SIMILARITY_THRESHOLD = 0.94
const TTL_MS = 24 * 60 * 60 * 1000

interface CacheEntry {
  answer: string
  citations: Array<{
    documentId: string
    fileName: string
    pageNumber: number
    snippet: string
  }>
  suggestedQuestions: string[]
}

interface CacheMetadata extends CacheEntry {
  workspaceId: string
  storedAt: number
}

export class SemanticCache {
  private index: Index | null = null
  private enabled = false

  constructor() {
    const url = process.env.UPSTASH_VECTOR_REST_URL
    const token = process.env.UPSTASH_VECTOR_REST_TOKEN
    if (!url || !token) {
      this.enabled = false
      return
    }
    try {
      this.index = new Index({ url, token })
      this.enabled = true
    } catch {
      this.enabled = false
    }
  }

  async lookup(workspaceId: string, queryEmbedding: number[]): Promise<CacheEntry | null> {
    if (!this.enabled || !this.index) return null
    try {
      const results = await this.index.query(
        { vector: queryEmbedding, topK: 1, includeMetadata: true },
        { namespace: workspaceId },
      )
      const best = results?.[0]
      if (!best) return null
      const score = best.score ?? 0
      const storedAt = (best.metadata as CacheMetadata | undefined)?.storedAt ?? 0
      if (Date.now() - storedAt > TTL_MS) return null
      if (score < SIMILARITY_THRESHOLD) return null
      return best.metadata as unknown as CacheEntry
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err) }, "semantic cache lookup failed")
      return null
    }
  }

  async store(workspaceId: string, queryEmbedding: number[], entry: CacheEntry): Promise<void> {
    if (!this.enabled || !this.index) return
    try {
      await this.index.upsert(
        {
          id: `${workspaceId}:${Date.now()}:${Math.random().toString(36).slice(2)}`,
          vector: queryEmbedding,
          metadata: { workspaceId, ...entry, storedAt: Date.now() } as Record<string, unknown>,
        },
        { namespace: workspaceId },
      )
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err) }, "semantic cache store failed")
    }
  }

  async invalidateWorkspace(workspaceId: string): Promise<void> {
    if (!this.enabled || !this.index) return
    try {
      await this.index.reset({ namespace: workspaceId })
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err), workspaceId }, "semantic cache invalidation failed")
    }
  }
}

export const semanticCache = new SemanticCache()
