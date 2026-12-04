import { NextResponse } from "next/server";
import { getDashboardSummary } from "@/lib/dashboard-service";

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: await getDashboardSummary(),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể tải dashboard";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
