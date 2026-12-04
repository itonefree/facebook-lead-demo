import type { AIProvider, LeadClassification } from "../ai.types";

export class OllamaProvider implements AIProvider {
  readonly name = "ollama" as const;

  constructor(
    private readonly baseUrl = process.env.OLLAMA_URL || "http://127.0.0.1:11434",
    private readonly model = process.env.OLLAMA_MODEL || "qwen2.5:7b",
  ) {}

  async classifyLead(content: string): Promise<LeadClassification> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        stream: false,
        format: "json",
        messages: [
          {
            role: "system",
            content:
              "Bạn là bộ phân loại lead Facebook. Chỉ trả về JSON hợp lệ, không giải thích ngoài JSON.",
          },
          {
            role: "user",
            content: buildPrompt(content),
          },
        ],
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Ollama lỗi ${response.status}: ${detail.slice(0, 300)}`);
    }

    const result = (await response.json()) as {
      message?: { content?: string };
    };
    return parseClassification(result.message?.content);
  }
}

export function buildPrompt(content: string): string {
  return `Phân loại bài viết Facebook sau. Lead nghĩa là người dùng hoặc doanh nghiệp có nhu cầu mua, thuê, đặt dịch vụ, tìm sản phẩm hoặc đang tìm nhà cung cấp.

Không phải lead: bài tự quảng cáo, tin tuyển dụng, tin bán sẵn, spam, thông báo chung.

Bài viết:
"""
${content.slice(0, 6000)}
"""

Trả đúng JSON có dạng:
{"isLead":true,"confidence":0.95,"reason":"ngắn gọn bằng tiếng Việt","category":"cần dịch vụ"}

confidence là số từ 0 đến 1. Nếu không chắc, confidence thấp.`;
}

export function parseClassification(raw: string | undefined): LeadClassification {
  if (!raw) {
    throw new Error("AI không trả về nội dung phân loại");
  }

  let value: unknown;
  try {
    value = JSON.parse(raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim());
  } catch {
    throw new Error("AI trả về JSON không hợp lệ");
  }

  if (
    typeof value !== "object" ||
    value === null ||
    typeof (value as Record<string, unknown>).isLead !== "boolean"
  ) {
    throw new Error("AI trả về kết quả phân loại không đúng định dạng");
  }

  const data = value as Record<string, unknown>;
  const confidence =
    typeof data.confidence === "number"
      ? Math.min(1, Math.max(0, data.confidence))
      : 0;

  return {
    isLead: data.isLead === true,
    confidence,
    reason: typeof data.reason === "string" ? data.reason : "",
    category: typeof data.category === "string" ? data.category : "khong-xac-dinh",
  };
}
