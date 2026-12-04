import type { LeadClassification } from "./ai.types";
import { getAIProvider } from "./ai.provider";

export async function classifyLead(
  content: string,
): Promise<LeadClassification> {
  const provider = getAIProvider();
  return provider.classifyLead(content);
}
