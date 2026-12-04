import { NextResponse } from "next/server";
import { getSyncRuns } from "@/lib/storage";

export async function GET() {
  try {
    const runs = await getSyncRuns();
    return NextResponse.json({ success: true, data: runs });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể tải lịch sử đồng bộ";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
