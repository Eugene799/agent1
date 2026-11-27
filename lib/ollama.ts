import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export function ollamaConfigured(): boolean {
  return Boolean(process.env.OLLAMA_API_KEY);
}

export function ollamaModel(id?: string) {
  const ollama = createOpenAICompatible({
    name: "ollama",
    baseURL: "https://ollama.com/v1",
    apiKey: process.env.OLLAMA_API_KEY ?? "",
  });
  return ollama(id ?? process.env.OLLAMA_MODEL ?? "glm-5.3-flash");
}
