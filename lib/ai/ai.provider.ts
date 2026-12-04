import type { AIProvider } from "./ai.types";
import { OllamaProvider } from "./providers/ollama.provider";
import { OpenAIProvider } from "./providers/openai.provider";
import { CustomProvider } from "./providers/custom.provider";
import { getIndustry } from "../industry-config";

export function getAIProvider(): AIProvider {
  const name = (process.env.AI_PROVIDER || "ollama").toLowerCase();
  if (name === "openai") return new OpenAIProvider();
  if (name === "custom") return new CustomProvider();
  if (name === "ollama") return new OllamaProvider();
  throw new Error(
    `AI_PROVIDER không hợp lệ: "${name}". Chọn ollama, openai hoặc custom.`,
  );
}

export function getAIProviderIdentity(industryCode = "RENTAL"): string {
  const name = (process.env.AI_PROVIDER || "ollama").toLowerCase();
  const industry = getIndustry(industryCode);
  if (name === "openai") {
    return `openai:${process.env.OPENAI_API_URL || "default"}:${process.env.OPENAI_MODEL || "gpt-4o-mini"}:${industry.promptVersion}`;
  }
  if (name === "custom") {
    return `custom:${process.env.CUSTOM_AI_URL || "unset"}:${process.env.CUSTOM_AI_MODEL || "default"}:${industry.promptVersion}`;
  }
  if (name === "ollama") {
    return `ollama:${process.env.OLLAMA_URL || "http://127.0.0.1:11434"}:${process.env.OLLAMA_MODEL || "qwen2.5:7b"}:${industry.promptVersion}`;
  }
  return `invalid:${name}`;
}
