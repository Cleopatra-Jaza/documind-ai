import { CohereClientV2 } from "cohere-ai"
import { logger } from "./logger"

const COHERE_API_KEY = process.env.COHERE_API_KEY?.trim()
const RERANK_MODEL = "rerank-v3.5"
const TOP_N = 5
const RERANK_TIMEOUT_MS = 10_000

interface RerankCandidate {
  document_id: string
  file_name: string
  page_number: number
  content: string
  similarity: number
}

interface RerankedChunk extends RerankCandidate {
  relevanceScore: number
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | null = null
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("rerank request timed out")), ms)
  })
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  }) as Promise<T>
}

export async function rerankChunks(
  query: string,
  candidates: RerankCandidate[],
): Promise<RerankedChunk[]> {
  if (!COHERE_API_KEY) {
    logger.warn({ route: "/api/chat" }, "rerank skipped: COHERE_API_KEY not set")
    return candidates.slice(0, TOP_N).map((c) => ({ ...c, relevanceScore: c.similarity }))
  }

  if (candidates.length === 0) return []

  try {
    const cohere = new CohereClientV2({ token: COHERE_API_KEY })
    const response = await withTimeout(
      cohere.rerank({
        model: RERANK_MODEL,
        query,
        documents: candidates.map((c) => c.content),
        topN: Math.min(TOP_N, candidates.length),
      }),
      RERANK_TIMEOUT_MS,
    )

    const results = response.results ?? []
    const reranked: RerankedChunk[] = []
    for (const r of results) {
      const c = candidates[r.index]
      if (c) {
        reranked.push({ ...c, relevanceScore: r.relevanceScore ?? 0 })
      }
    }
    reranked.sort((a, b) => b.relevanceScore - a.relevanceScore)
    return reranked
  } catch (err) {
    logger.warn({
      route: "/api/chat",
      err: err instanceof Error ? err.message : String(err),
    }, "rerank failed; falling back to top RRF chunks")
    return candidates.slice(0, TOP_N).map((c) => ({ ...c, relevanceScore: c.similarity }))
  }
}
