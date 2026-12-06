import { createGoogle as createGoogleGenerativeAI } from "@ai-sdk/google"

const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim()

const googleGenAI = createGoogleGenerativeAI({ apiKey })

const embeddingModel = googleGenAI.textEmbeddingModel("gemini-embedding-001")

export async function embedText(text: string): Promise<number[]> {
  const result = await embeddingModel.doEmbed({ values: [text], providerOptions: { google: { outputDimensionality: 768 } } })
  return result.embeddings[0]
}

const BATCH_SIZE = 5
const BATCH_DELAY_MS = 1000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const allEmbeddings: number[][] = []
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE).filter((t) => t.trim().length > 0)
    if (batch.length === 0) continue
    const result = await embeddingModel.doEmbed({ values: batch, providerOptions: { google: { outputDimensionality: 768 } } })
    allEmbeddings.push(...result.embeddings)
    if (i + BATCH_SIZE < texts.length) {
      await sleep(BATCH_DELAY_MS)
    }
  }
  return allEmbeddings
}

export { googleGenAI }
