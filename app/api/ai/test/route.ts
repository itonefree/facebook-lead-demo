import { NextResponse } from "next/server";
import { getAIProvider, getAIProviderIdentity } from "@/lib/ai/ai.provider";
import type { AIClassificationBatchResult } from "@/lib/ai/ai.types";
import { runRentalAIValidation } from "@/lib/ai/rental-fixtures";
import { getIndustry } from "@/lib/industry-config";
import { getAppSettings, saveAIValidation } from "@/lib/storage";

type GenericFixture = {
  id: string;
  content: string;
  expected: "POTENTIAL_LEAD" | "NOT_RELEVANT" | "UNCERTAIN";
};

export async function POST() {
  const provider = getAIProvider();
  const settings = await getAppSettings();
  const industry = getIndustry(settings.activeIndustryCode);

  let results: Array<{
    id: string;
    passed: boolean;
    expected: string;
    actual?: unknown;
    error?: string;
  }>;

  if (industry.code === "RENTAL") {
    results = await runRentalAIValidation(provider);
  } else {
    const fixtures: GenericFixture[] = [
      {
        id: "direct-customer-request",
        content: `Mình đang có nhu cầu thật: ${industry.positiveSignals[0]}. Có ai tư vấn giúp không?`,
        expected: "POTENTIAL_LEAD",
      },
      {
        id: "specific-customer-request",
        content: `Tôi cần dịch vụ này cho nhu cầu cá nhân. ${industry.positiveSignals[1]}`,
        expected: "POTENTIAL_LEAD",
      },
      {
        id: "informational-request",
        content: `Có ai biết thông tin về ${industry.name} hoặc người cung cấp đáng tin cậy không?`,
        expected: "UNCERTAIN",
      },
      {
        id: "provider-advertisement",
        content: `Chúng tôi cung cấp dịch vụ thuộc lĩnh vực ${industry.name}. Liên hệ để được tư vấn và báo giá.`,
        expected: "NOT_RELEVANT",
      },
      {
        id: "provider-signal",
        content: industry.negativeSignals.join(". "),
        expected: "NOT_RELEVANT",
      },
      {
        id: "unrelated-content",
        content: "Cửa hàng đang giảm giá phụ kiện điện thoại cuối tuần này.",
        expected: "NOT_RELEVANT",
      },
      {
        id: "ambiguous-content",
        content: "Có ai biết khu vực này có dịch vụ phù hợp không?",
        expected: "UNCERTAIN",
      },
    ];

    let batchResults: AIClassificationBatchResult[];
    let batchError: string | undefined;
    try {
      batchResults = await provider.classifyBatch(
        fixtures.map(({ id, content }) => ({ id, content })),
        industry,
      );
    } catch (error) {
      batchError =
        error instanceof Error ? error.message : "Lỗi phân loại batch";
      batchResults = [];
    }

    const resultById = new Map<string, AIClassificationBatchResult>();
    let invalidBatch = false;
    for (const result of batchResults) {
      if (!fixtures.some((fixture) => fixture.id === result.id) || resultById.has(result.id)) {
        invalidBatch = true;
        continue;
      }
      resultById.set(result.id, result);
    }

    results = [];
    for (const fixture of fixtures) {
      const batchResult = invalidBatch ? undefined : resultById.get(fixture.id);
      let actual = batchResult?.success
        ? batchResult.classification
        : undefined;
      let errorMessage =
        batchError ??
        (batchResult && !batchResult.success ? batchResult.error : undefined);
      if (!actual) {
        const retryStartedAt = Date.now();
        let retrySucceeded = false;
        try {
          actual = await provider.classifyLead(fixture.content, industry);
          if (actual.industryCode !== industry.code) {
            throw new Error(
              `AI trả kết quả ngành ${actual.industryCode}, cần ${industry.code}`,
            );
          }
          retrySucceeded = true;
          errorMessage = undefined;
        } catch (error) {
          const retryError =
            error instanceof Error
              ? error.message
              : "Lỗi AI không xác định";
          errorMessage = [errorMessage, retryError].filter(Boolean).join("; ");
        } finally {
          console.info("AI validation retry completed", {
            provider: provider.name,
            industry: industry.code,
            id: fixture.id,
            durationMs: Date.now() - retryStartedAt,
            success: retrySucceeded,
          });
        }
      }
      if (!actual) {
        results.push({
          id: fixture.id,
          passed: false,
          expected: fixture.expected,
          error: errorMessage ?? "Batch không trả kết quả cho bài viết",
        });
        continue;
      }

      const issues: string[] = [];
      if (actual.classification !== fixture.expected) {
        issues.push(
          `nhãn ${actual.classification}, cần ${fixture.expected}`,
        );
      }
      if (
        actual.classification === "POTENTIAL_LEAD" &&
        actual.leadScore < industry.leadThreshold
      ) {
        issues.push(`điểm ${actual.leadScore} thấp hơn ngưỡng lead`);
      }
      if (
        actual.classification !== "POTENTIAL_LEAD" &&
        actual.leadScore >= industry.leadThreshold
      ) {
        issues.push(`điểm ${actual.leadScore} vượt ngưỡng lead`);
      }
      for (const field of industry.extractionFields) {
        if (!(field.key in actual.extracted)) {
          issues.push(`thiếu trường trích xuất ${field.key}`);
        }
      }
      results.push({
        id: fixture.id,
        passed: issues.length === 0,
        expected: fixture.expected,
        actual,
        ...(issues.length > 0 ? { error: issues.join("; ") } : {}),
      });
    }
  }

  const passedCount = results.filter((result) => result.passed).length;
  const totalCount = results.length;
  const passed = totalCount > 0 && passedCount === totalCount;
  const firstError = results.find((result) => !result.passed)?.error;

  try {
    await saveAIValidation({
      providerIdentity: getAIProviderIdentity(industry.code),
      industryCode: industry.code,
      passedAt: new Date().toISOString(),
      passed,
      summary: `${passedCount}/${totalCount} bài kiểm thử ${industry.code} đạt`,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể lưu kết quả kiểm thử";
    return NextResponse.json(
      { success: false, message, results },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      success: passed,
      message: passed
        ? `AI ${provider.name} đã vượt qua ${totalCount} bài kiểm thử ngành ${industry.code}`
        : `AI chưa đạt kiểm thử ${industry.code} (${passedCount}/${totalCount}). ${firstError ?? ""}`,
      provider: provider.name,
      passedCount,
      totalCount,
      results,
    },
    { status: passed ? 200 : 422 },
  );
}
