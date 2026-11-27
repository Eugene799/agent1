import { generateText } from "ai";
import { ollamaConfigured, ollamaModel } from "../lib/ollama.ts";

if (!ollamaConfigured()) {
  console.error("OLLAMA_API_KEY is not set. Add it to .env and rerun.");
  process.exit(1);
}

const { text } = await generateText({
  model: ollamaModel(),
  system: "Answer in one short sentence.",
  prompt: "Say hello and tell me which model you are.",
});

console.log("Ollama reply:");
console.log(text);
