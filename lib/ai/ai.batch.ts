import type {
  AIClassificationBatchResult,
  AIClassificationRequest,
  LeadClassification,
} from "./ai.types";
import type { IndustryConfig } from "../industry-config";

export const AI_BATCH_SIZE = 5;
export const AI_MAX_CONCURRENCY = 2;

export async function classifyBatchWithConcurrency(
  providerName: string,
  items: readonly AIClassificationRequest[],
  industry: IndustryConfig,
  classify: (content: string) => Promise<LeadClassification>,
  concurrency = AI_MAX_CONCURRENCY,
): Promise<AIClassificationBatchResult[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("Concurrency phải là số nguyên dương");
  }

  const ids = new Set<string>();
  for (const item of items) {
    if (!item.id.trim()) {
      throw new Error("Mỗi bài cần có ID riêng trước khi phân loại batch");
    }
    if (ids.has(item.id)) {
      throw new Error(`ID bài viết bị trùng trong batch: ${item.id}`);
    }
    ids.add(item.id);
  }

  const startedAt = Date.now();
  const results = new Array<AIClassificationBatchResult>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;

      const item = items[index];
      const itemStartedAt = Date.now();
      try {
        const classification = await classify(item.content);
        if (classification.industryCode !== industry.code) {
          throw new Error(
            `AI trả kết quả ngành ${classification.industryCode}, cần ${industry.code}`,
          );
        }
        results[index] = {
          id: item.id,
          success: true,
          classification,
          durationMs: Date.now() - itemStartedAt,
        };
      } catch (error) {
        results[index] = {
          id: item.id,
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Lỗi phân loại AI không xác định",
          durationMs: Date.now() - itemStartedAt,
        };
      }

      const result = results[index];
      console.info("AI classification item completed", {
        provider: providerName,
        industry: industry.code,
        id: item.id,
        durationMs: result.durationMs,
        success: result.success,
      });
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, items.length) },
      () => worker(),
    ),
  );

  if (results.some((result) => result === undefined)) {
    throw new Error("AI batch kết thúc nhưng thiếu kết quả cho bài viết");
  }

  console.info("AI classification batch completed", {
    provider: providerName,
    industry: industry.code,
    count: items.length,
    durationMs: Date.now() - startedAt,
    concurrency: Math.min(concurrency, items.length),
  });
  return results;
}
