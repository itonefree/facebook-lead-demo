import type {
  ClassificationLabel,
  IndustryConfig,
} from "../industry-config";

export type AIProviderName = "ollama" | "openai" | "custom";
export type { ClassificationLabel } from "../industry-config";

export type LeadExtractionValue = string | string[] | null;
export type LeadExtraction = Record<string, LeadExtractionValue>;

export type AIClassificationRequest = {
  id: string;
  content: string;
};

export type AIClassificationBatchResult =
  | {
      id: string;
      success: true;
      classification: LeadClassification;
      durationMs: number;
    }
  | {
      id: string;
      success: false;
      error: string;
      durationMs: number;
    };

export type LeadClassification = {
  industryCode: string;
  classification: ClassificationLabel;
  leadScore: number;
  reason: string;
  extracted: LeadExtraction;
};

export type LegacyLeadClassification = {
  isLead: boolean;
  confidence: number;
  reason: string;
  category: string;
};

export function isLeadClassification(
  value: LeadClassification | LegacyLeadClassification | undefined,
): value is LeadClassification {
  return Boolean(
    value &&
      "industryCode" in value &&
      "classification" in value &&
      "leadScore" in value &&
      "extracted" in value,
  );
}

export interface AIProvider {
  readonly name: AIProviderName;
  classifyLead(
    content: string,
    industry: IndustryConfig,
  ): Promise<LeadClassification>;
  classifyBatch(
    items: readonly AIClassificationRequest[],
    industry: IndustryConfig,
  ): Promise<AIClassificationBatchResult[]>;
}
