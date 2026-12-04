export type AIProviderName = "ollama" | "openai" | "custom";

export type LeadClassification = {
  isLead: boolean;
  confidence: number;
  reason: string;
  category: string;
};

export interface AIProvider {
  readonly name: AIProviderName;
  classifyLead(content: string): Promise<LeadClassification>;
}
