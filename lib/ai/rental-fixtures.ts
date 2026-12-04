import type {
  AIClassificationBatchResult,
  AIProvider,
  ClassificationLabel,
  LeadClassification,
} from "./ai.types";
import { classifyLead } from "./ai.classifier";
import { AI_BATCH_SIZE } from "./ai.batch";
import { ACTIVE_INDUSTRY } from "../industry-config";

export type RentalFixture = {
  id: string;
  content: string;
  expected: ClassificationLabel;
  requiredExtraction?: Record<string, string | string[]>;
  emptyFields?: string[];
};

export const RENTAL_AI_FIXTURES: readonly RentalFixture[] = [
  {
    id: "request-with-budget",
    content: "Em cần tìm phòng 2tr ở Quận 12 ạ.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      need: "phòng",
      area: "Quận 12",
      budget: "2",
    },
    emptyFields: ["contact", "moveInTime"],
  },
  {
    id: "request-with-multiple-areas",
    content:
      "Em tìm phòng Quận 12 hoặc Gò Vấp gần CVPMQT khoảng 5tr cho 4 người.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      area: "CVPMQT",
      budget: "5",
      occupants: "4 người",
    },
  },
  {
    id: "request-with-specific-requirements",
    content:
      "Em tìm phòng 4tr, phòng gì cũng được nhưng cần chỗ sạc xe điện.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      need: "phòng",
      budget: "4",
      requirements: ["sạc xe điện"],
    },
  },
  {
    id: "ready-to-rent",
    content:
      "Em cần thuê phòng trọ gần công ty, có phòng phù hợp thì em chốt ngay hôm nay.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      need: "thuê phòng",
      area: "gần công ty",
    },
    emptyFields: ["contact", "budget"],
  },
  {
    id: "asking-for-recommendation",
    content:
      "Có ai biết phòng nào giá mềm không? Giới thiệu giúp em với.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      need: "phòng",
    },
    emptyFields: ["contact", "moveInTime"],
  },
  {
    id: "landlord-advertisement",
    content:
      "Cho thuê phòng có gác, máy lạnh, giá 3 triệu/tháng, liên hệ 0900000000.",
    expected: "NOT_RELEVANT",
    emptyFields: ["need", "area", "moveInTime", "occupants"],
  },
  {
    id: "broker-advertisement",
    content:
      "Bên em còn nhiều phòng trọ, hỗ trợ tìm phòng và xem phòng, gọi 0900000000.",
    expected: "NOT_RELEVANT",
    emptyFields: ["need", "area", "budget", "moveInTime"],
  },
  {
    id: "unrelated-post",
    content: "Cửa hàng điện thoại đang giảm giá phụ kiện cuối tuần này.",
    expected: "NOT_RELEVANT",
    emptyFields: [
      "need",
      "area",
      "budget",
      "moveInTime",
      "occupants",
      "gender",
      "contact",
    ],
  },
  {
    id: "spelling-errors",
    content: "Minh can tim phong tro gan cong ty, co phong nao gioi thieu minh voi.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      need: "phòng",
      area: "gần công ty",
    },
  },
  {
    id: "unaccented-and-abbreviated",
    content:
      "Em can tro Q12, gan CVPMQT, 4 nguoi, tam 5tr, vao ngay dc khong?",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      area: "Q12",
      budget: "5",
      occupants: "4 người",
    },
  },
  {
    id: "needs-place-near-work",
    content: "Mình cần chỗ ở gần công ty.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      need: "chỗ ở",
      area: "gần",
    },
    emptyFields: ["budget", "contact", "moveInTime"],
  },
  {
    id: "moving-soon",
    content: "Sắp chuyển lên Hóc Môn, cần tìm chỗ ở.",
    expected: "POTENTIAL_LEAD",
    requiredExtraction: {
      need: "chỗ ở",
      area: "Hóc Môn",
    },
    emptyFields: ["budget", "contact"],
  },
];

export type RentalFixtureResult = {
  id: string;
  passed: boolean;
  expected: ClassificationLabel;
  actual?: LeadClassification;
  error?: string;
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLocaleLowerCase("vi-VN");
}

function hasExpectedValue(
  actual: LeadClassification["extracted"][string],
  expected: string | string[],
): boolean {
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      expected.every((item) =>
        actual.some((value) =>
          normalizeText(value).includes(normalizeText(item)),
        ),
      )
    );
  }
  return (
    typeof actual === "string" &&
    normalizeText(actual).includes(normalizeText(expected))
  );
}

async function retryFixture(
  provider: AIProvider,
  fixture: RentalFixture,
): Promise<LeadClassification> {
  const startedAt = Date.now();
  let success = false;
  try {
    const result = await classifyLead(
      fixture.content,
      provider,
      ACTIVE_INDUSTRY,
    );
    if (result.industryCode !== ACTIVE_INDUSTRY.code) {
      throw new Error(
        `AI trả kết quả ngành ${result.industryCode}, cần ${ACTIVE_INDUSTRY.code}`,
      );
    }
    success = true;
    return result;
  } finally {
    console.info("AI validation retry completed", {
      provider: provider.name,
      industry: ACTIVE_INDUSTRY.code,
      id: fixture.id,
      durationMs: Date.now() - startedAt,
      success,
    });
  }
}

export async function runRentalAIValidation(
  provider: AIProvider,
): Promise<RentalFixtureResult[]> {
  const results: RentalFixtureResult[] = [];

  for (let offset = 0; offset < RENTAL_AI_FIXTURES.length; offset += AI_BATCH_SIZE) {
    const fixtures = RENTAL_AI_FIXTURES.slice(offset, offset + AI_BATCH_SIZE);
    let batchResults: AIClassificationBatchResult[] = [];
    let batchError: string | undefined;
    try {
      batchResults = await provider.classifyBatch(
        fixtures.map(({ id, content }) => ({ id, content })),
        ACTIVE_INDUSTRY,
      );
    } catch (error) {
      batchError =
        error instanceof Error ? error.message : "Lỗi phân loại batch";
    }

    const resultById = new Map<string, AIClassificationBatchResult>();
    let invalidBatch = false;
    for (const result of batchResults) {
      if (
        !fixtures.some((fixture) => fixture.id === result.id) ||
        resultById.has(result.id)
      ) {
        invalidBatch = true;
        continue;
      }
      resultById.set(result.id, result);
    }

    for (const fixture of fixtures) {
      const batchResult = invalidBatch ? undefined : resultById.get(fixture.id);
      let actual = batchResult?.success
        ? batchResult.classification
        : undefined;
      let retryError =
        batchError ??
        (batchResult && !batchResult.success ? batchResult.error : undefined);

      if (!actual) {
        try {
          actual = await retryFixture(provider, fixture);
          retryError = undefined;
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : "Lỗi AI không xác định";
          retryError = [retryError, message].filter(Boolean).join("; ");
        }
      }

      if (!actual) {
        results.push({
          id: fixture.id,
          passed: false,
          expected: fixture.expected,
          error: retryError ?? "Batch không trả kết quả cho bài viết",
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
        fixture.expected === "POTENTIAL_LEAD" &&
        actual.leadScore < ACTIVE_INDUSTRY.leadThreshold
      ) {
        issues.push(`điểm ${actual.leadScore} thấp hơn ngưỡng lead`);
      }
      if (
        fixture.expected !== "POTENTIAL_LEAD" &&
        actual.leadScore >= ACTIVE_INDUSTRY.leadThreshold
      ) {
        issues.push(`điểm ${actual.leadScore} vượt ngưỡng lead`);
      }

      for (const [field, expected] of Object.entries(
        fixture.requiredExtraction ?? {},
      )) {
        if (!hasExpectedValue(actual.extracted[field], expected)) {
          issues.push(`thiếu thông tin trích xuất ${field}`);
        }
      }

      for (const field of fixture.emptyFields ?? []) {
        const value = actual.extracted[field];
        if (value !== null && !(Array.isArray(value) && value.length === 0)) {
          issues.push(`suy đoán trường ${field} không có trong bài`);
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

  return results;
}
