import type { LeadClassification } from "./ai.types";
import { getAIProvider } from "./ai.provider";
import { ACTIVE_INDUSTRY, type IndustryConfig } from "../industry-config";
import type { AIProvider } from "./ai.types";

export async function classifyLead(
  content: string,
  provider: AIProvider = getAIProvider(),
  industry: IndustryConfig = ACTIVE_INDUSTRY,
): Promise<LeadClassification> {
  return provider.classifyLead(content, industry);
}
