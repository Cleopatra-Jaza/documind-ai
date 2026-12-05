import { google } from "@ai-sdk/google"

const embeddingModel = google.textEmbeddingModel("text-embedding-004")

export async function embedText(text: string): Promise<number[]> {
  const result = await embeddingModel.doEmbed({ values: [text] })
  return result.embeddings[0]
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const result = await embeddingModel.doEmbed({ values: texts })
  return result.embeddings
}
