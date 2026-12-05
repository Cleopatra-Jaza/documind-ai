import { createGoogle as createGoogleGenerativeAI } from "@ai-sdk/google"

const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim()

const googleGenAI = createGoogleGenerativeAI({ apiKey })

const embeddingModel = googleGenAI.textEmbeddingModel("gemini-embedding-001")

export async function embedText(text: string): Promise<number[]> {
  const result = await embeddingModel.doEmbed({ values: [text], providerOptions: { google: { outputDimensionality: 768 } } })
  return result.embeddings[0]
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const result = await embeddingModel.doEmbed({ values: texts, providerOptions: { google: { outputDimensionality: 768 } } })
  return result.embeddings
}

export { googleGenAI }
