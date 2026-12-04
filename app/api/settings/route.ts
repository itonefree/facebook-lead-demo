import { NextResponse } from "next/server";
import { getAppSettings, updateActiveIndustry } from "@/lib/storage";
import {
  INDUSTRY_REGISTRY,
  getIndustry,
} from "@/lib/industry-config";
import { getAIProvider } from "@/lib/ai/ai.provider";

export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json({
      success: true,
      data: {
        ...settings,
        availableIndustries: Object.values(INDUSTRY_REGISTRY),
        aiProvider: getAIProvider().name,
        leadThreshold:
          getIndustry(settings.activeIndustryCode).leadThreshold,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể tải cấu hình";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { activeIndustryCode?: string };
    if (!body.activeIndustryCode) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã ngành nghề" },
        { status: 400 },
      );
    }

    getIndustry(body.activeIndustryCode);
    const settings = await updateActiveIndustry(body.activeIndustryCode);
    return NextResponse.json({
      success: true,
      message: "Đã lưu cấu hình ngành nghề",
      data: settings,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể lưu cấu hình";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
