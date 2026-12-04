import type { AIProvider } from "./ai.types";
import { OllamaProvider } from "./providers/ollama.provider";
import { OpenAIProvider } from "./providers/openai.provider";
import { CustomProvider } from "./providers/custom.provider";

export function getAIProvider(): AIProvider {
  const name = (process.env.AI_PROVIDER || "ollama").toLowerCase();

  if (name === "openai") {
    return new OpenAIProvider();
  }
  if (name === "custom") {
    return new CustomProvider();
  }
  return new OllamaProvider();
}
