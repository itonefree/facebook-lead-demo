import assert from "node:assert/strict";
import { test } from "node:test";
import type {
  AIProvider,
  LeadExtraction,
  LeadClassification,
} from "../lib/ai/ai.types";
import { classifyBatchWithConcurrency } from "../lib/ai/ai.batch";
import { classifyLead } from "../lib/ai/ai.classifier";
import {
  buildPrompt,
  OllamaProvider,
  parseClassification,
} from "../lib/ai/providers/ollama.provider";
import {
  RENTAL_AI_FIXTURES,
  runRentalAIValidation,
} from "../lib/ai/rental-fixtures";
import {
  ACTIVE_INDUSTRY,
  INDUSTRY_REGISTRY,
  getIndustry,
  type IndustryConfig,
} from "../lib/industry-config";

function fixtureClassification(
  fixture: (typeof RENTAL_AI_FIXTURES)[number],
  industry: IndustryConfig,
): LeadClassification {
  const required = fixture.requiredExtraction ?? {};
  const score =
    fixture.expected === "POTENTIAL_LEAD"
      ? 90
      : fixture.expected === "UNCERTAIN"
        ? 35
        : 5;

  return {
    industryCode: industry.code,
    classification: fixture.expected,
    leadScore: score,
    reason: "Mock output for fixture contract test",
    extracted: Object.fromEntries(
      industry.extractionFields.map(({ key, type }) => [
        key,
        required[key] ?? (type === "ARRAY" ? [] : null),
      ]),
    ) as LeadExtraction,
  };
}

function createMockProvider(
  classify: AIProvider["classifyLead"],
  onBatch?: (size: number) => void,
): AIProvider {
  return {
    name: "ollama",
    classifyLead: classify,
    classifyBatch(items, industry) {
      onBatch?.(items.length);
      return classifyBatchWithConcurrency(
        "ollama-mock",
        items,
        industry,
        (content) => classify(content, industry),
      );
    },
  };
}

test("rental fixtures use batches of five and validate without network calls", async () => {
  let callCount = 0;
  const batchSizes: number[] = [];
  const mockProvider = createMockProvider(
    async (content, industry) => {
      callCount += 1;
      assert.equal(industry.code, "RENTAL");
      const fixture = RENTAL_AI_FIXTURES.find(
        (item) => item.content === content,
      );
      assert.ok(fixture, "fixture should be present in the test dataset");
      return fixtureClassification(fixture, industry);
    },
    (size) => batchSizes.push(size),
  );

  const results = await runRentalAIValidation(mockProvider);
  assert.equal(callCount, RENTAL_AI_FIXTURES.length);
  assert.deepEqual(batchSizes, [5, 5, 2]);
  assert.equal(results.length, RENTAL_AI_FIXTURES.length);
  assert.ok(results.every((result) => result.passed));
});

test("a failed batch item can be retried alone without losing other results", async () => {
  const firstItem = RENTAL_AI_FIXTURES[0];
  let firstItemCalls = 0;
  const mockProvider = createMockProvider(async (content, industry) => {
    const fixture = RENTAL_AI_FIXTURES.find(
      (item) => item.content === content,
    );
    assert.ok(fixture);
    if (fixture.id === firstItem.id && firstItemCalls++ === 0) {
      throw new Error("temporary model error");
    }
    return fixtureClassification(fixture, industry);
  });

  const results = await runRentalAIValidation(mockProvider);
  assert.ok(results.every((result) => result.passed));
  assert.equal(firstItemCalls, 2);
});

test("classifier accepts an injected provider and active RENTAL config", async () => {
  let receivedIndustry = "";
  const mockProvider = createMockProvider(async (_content, industry) => {
    receivedIndustry = industry.code;
    return fixtureClassification(RENTAL_AI_FIXTURES[0], industry);
  });

  const result = await classifyLead(
    "Mình cần thuê phòng trọ.",
    mockProvider,
    ACTIVE_INDUSTRY,
  );
  assert.equal(receivedIndustry, "RENTAL");
  assert.equal(result.classification, "POTENTIAL_LEAD");
});

test("rental prompt prioritizes intent and distinguishes tenants from ads", () => {
  const prompt = buildPrompt(
    "Cho thuê phòng có gác.",
    ACTIVE_INDUSTRY,
  );
  assert.match(prompt, /POTENTIAL_LEAD/);
  assert.match(prompt, /NOT_RELEVANT/);
  assert.match(prompt, /UNCERTAIN/);
  assert.match(prompt, /chủ nhà/i);
  assert.match(prompt, /môi giới/i);
  assert.match(prompt, /không hạ điểm chỉ vì thiếu/i);
  assert.match(prompt, /không trả mảng cho trường STRING/i);
  assert.match(prompt, /Cho thuê phòng có gác/);
  assert.match(prompt, /em cần tìm phòng 2tr/i);
  assert.match(prompt, /Quận 12, Gò Vấp/);
  assert.doesNotMatch(prompt, /"classification": "UNCERTAIN"/);
});

test("parser clamps score and validates extraction types from profile schema", () => {
  const result = parseClassification(
    JSON.stringify({
      industryCode: "RENTAL",
      classification: "POTENTIAL_LEAD",
      leadScore: 110.2,
      reason: "Người viết đang tìm thuê",
      extracted: {
        area: ["Quận 12", "Gò Vấp"],
        requirements: ["có gác"],
      },
    }),
    ACTIVE_INDUSTRY,
  );
  assert.equal(result.leadScore, 100);
  assert.equal(result.extracted.area, "Quận 12, Gò Vấp");
  assert.deepEqual(result.extracted.requirements, ["có gác"]);

  const legacyRentalResult = parseClassification(
    JSON.stringify({
      industryCode: "RENTAL",
      classification: "POTENTIAL_LEAD",
      leadScore: 82,
      reason: "Legacy field name",
      extracted: { rentalNeed: "Tìm phòng", requirements: [] },
    }),
    ACTIVE_INDUSTRY,
  );
  assert.equal(legacyRentalResult.extracted.need, "Tìm phòng");

  assert.throws(
    () =>
      parseClassification(
        JSON.stringify({
          industryCode: "RENTAL",
          classification: "POTENTIAL_LEAD",
          leadScore: 80,
          reason: "",
          extracted: { requirements: "có gác" },
        }),
        ACTIVE_INDUSTRY,
      ),
    /cần ARRAY/,
  );

  assert.throws(
    () =>
      parseClassification(
        JSON.stringify({
          industryCode: "RENTAL",
          classification: "POTENTIAL_LEAD",
          leadScore: 80,
          reason: "",
          extracted: { need: 42 },
        }),
        ACTIVE_INDUSTRY,
      ),
    /cần STRING/,
  );

  assert.throws(
    () =>
      parseClassification(
        JSON.stringify({
          industryCode: "RENTAL",
          classification: "POTENTIAL_LEAD",
          leadScore: 80,
          reason: "",
          extracted: { area: ["Quận 12", 12] },
        }),
        ACTIVE_INDUSTRY,
      ),
    /cần STRING/,
  );

  assert.throws(
    () =>
      parseClassification(
        JSON.stringify({
          industryCode: "OTHER",
          classification: "POTENTIAL_LEAD",
          leadScore: 80,
          reason: "",
          extracted: {},
        }),
        ACTIVE_INDUSTRY,
      ),
    /không đúng định dạng/,
  );
});

test("shared prompt and parser use the selected industry's extraction schema", () => {
  const wedding = getIndustry("WEDDING");
  const prompt = buildPrompt(
    "Mình cần trang trí gia tiên ở Bình Dương vào tháng 12.",
    wedding,
  );
  assert.match(prompt, /WEDDING/);
  assert.match(prompt, /eventDate \(STRING\)/);
  assert.doesNotMatch(prompt, /phòng trọ/);

  const result = parseClassification(
    JSON.stringify({
      industryCode: "WEDDING",
      classification: "POTENTIAL_LEAD",
      leadScore: 82,
      reason: "Đang tìm dịch vụ cưới",
      extracted: {
        need: "Trang trí gia tiên",
        area: "Bình Dương",
        eventDate: "Tháng 12",
        budget: null,
        services: ["trang trí gia tiên"],
        guestCount: null,
        contact: null,
      },
    }),
    wedding,
  );
  assert.equal(result.industryCode, "WEDDING");
  assert.equal(result.extracted.area, "Bình Dương");
  assert.equal(result.extracted.eventDate, "Tháng 12");
  assert.deepEqual(
    Object.keys(result.extracted),
    wedding.extractionFields.map((field) => field.key),
  );
});

test("industry examples conform to their typed extraction schemas", () => {
  for (const industry of Object.values(INDUSTRY_REGISTRY)) {
    const fields = new Map(
      industry.extractionFields.map((field) => [field.key, field]),
    );
    for (const example of industry.examples) {
      assert.ok(example.leadScore >= 0 && example.leadScore <= 100);
      if (example.classification === "POTENTIAL_LEAD") {
        assert.ok(example.leadScore >= industry.leadThreshold);
      }
      assert.deepEqual(
        Object.keys(example.extracted).sort(),
        [...fields.keys()].sort(),
      );
      for (const field of industry.extractionFields) {
        const value = example.extracted[field.key];
        if (field.type === "ARRAY") {
          assert.ok(Array.isArray(value));
        } else {
          assert.ok(value === null || typeof value === "string");
        }
      }
    }
  }
});

test("batch preserves IDs and order, limits concurrency, and isolates failures", async () => {
  let active = 0;
  let maxActive = 0;
  const items = Array.from({ length: 5 }, (_, index) => ({
    id: `post-${index}`,
    content: index === 2 ? "fail" : `content-${index}`,
  }));
  const results = await classifyBatchWithConcurrency(
    "test",
    items,
    ACTIVE_INDUSTRY,
    async (content) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      if (content === "fail") throw new Error("classification failed");
      return fixtureClassification(RENTAL_AI_FIXTURES[0], ACTIVE_INDUSTRY);
    },
    2,
  );

  assert.deepEqual(results.map((result) => result.id), items.map((item) => item.id));
  assert.equal(maxActive, 2);
  assert.equal(results.filter((result) => result.success).length, 4);
  assert.equal(results[2].success, false);
  if (!results[2].success) {
    assert.match(results[2].error, /classification failed/);
  }
  assert.ok(results.every((result) => result.durationMs >= 0));
});

test("batch rejects duplicate IDs before calling the provider", async () => {
  let callCount = 0;
  await assert.rejects(
    classifyBatchWithConcurrency(
      "test",
      [
        { id: "duplicate", content: "first" },
        { id: "duplicate", content: "second" },
      ],
      ACTIVE_INDUSTRY,
      async () => {
        callCount += 1;
        return fixtureClassification(RENTAL_AI_FIXTURES[0], ACTIVE_INDUSTRY);
      },
    ),
    /ID bài viết bị trùng/,
  );
  assert.equal(callCount, 0);
});

test("Ollama single and batch classification isolate each post in its own request", async () => {
  const originalFetch = globalThis.fetch;
  const prompts: string[] = [];
  let activeRequests = 0;
  let maxActiveRequests = 0;
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as {
      messages: Array<{ content: string }>;
      options: { temperature: number };
    };
    assert.equal(body.options.temperature, 0);
    prompts.push(body.messages[1].content);
    activeRequests += 1;
    maxActiveRequests = Math.max(maxActiveRequests, activeRequests);
    await new Promise((resolve) => setTimeout(resolve, 5));
    activeRequests -= 1;
    return new Response(
      JSON.stringify({
        message: {
          content: JSON.stringify({
            industryCode: "RENTAL",
            classification: "POTENTIAL_LEAD",
            leadScore: 82,
            reason: "Đang tìm thuê",
            extracted: {
              need: "Tìm phòng",
              area: null,
              budget: null,
              moveInTime: null,
              occupants: null,
              gender: null,
              requirements: [],
              contact: null,
            },
          }),
        },
      }),
      { status: 200 },
    );
  };

  try {
    const provider = new OllamaProvider("http://localhost:11434", "test-model");
    const single = await provider.classifyLead("single post", ACTIVE_INDUSTRY);
    assert.equal(single.classification, "POTENTIAL_LEAD");

    const firstItems = Array.from({ length: 5 }, (_, index) => ({
      id: `first-${index}`,
      content: `first unique post content ${index}`,
    }));
    const secondItems = Array.from({ length: 5 }, (_, index) => ({
      id: `second-${index}`,
      content: `second unique post content ${index}`,
    }));
    const [firstBatch, secondBatch] = await Promise.all([
      provider.classifyBatch(firstItems, ACTIVE_INDUSTRY),
      new OllamaProvider("http://localhost:11434", "test-model").classifyBatch(
        secondItems,
        ACTIVE_INDUSTRY,
      ),
    ]);

    assert.equal(prompts.length, 11);
    assert.deepEqual(firstBatch.map((result) => result.id), firstItems.map((item) => item.id));
    assert.deepEqual(secondBatch.map((result) => result.id), secondItems.map((item) => item.id));
    assert.ok(firstBatch.every((result) => result.success));
    assert.ok(secondBatch.every((result) => result.success));
    assert.equal(maxActiveRequests, 2);
    for (const item of [...firstItems, ...secondItems]) {
      assert.equal(
        prompts.filter((prompt) => prompt.includes(item.content)).length,
        1,
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Ollama timeout is surfaced as a provider error", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    const response = new Response("");
    response.text = async () => {
      throw new DOMException("Request timed out", "TimeoutError");
    };
    return response;
  };

  try {
    const provider = new OllamaProvider("http://localhost:11434", "test-model");
    await assert.rejects(
      provider.classifyLead("some post", ACTIVE_INDUSTRY),
      /Ollama timeout sau 120000ms/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
