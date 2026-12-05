import { createGoogle as createGoogleGenerativeAI } from "@ai-sdk/google"

const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim();

const googleGenAI = createGoogleGenerativeAI({ apiKey });

const embeddingModel = googleGenAI.textEmbeddingModel("text-embedding-004")

export async function embedText(text: string): Promise<number[]> {
  const result = await embeddingModel.doEmbed({ values: [text] })
  return result.embeddings[0]
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const result = await embeddingModel.doEmbed({ values: texts })
  return result.embeddings
}

export { googleGenAI }
