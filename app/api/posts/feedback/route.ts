import { NextResponse } from "next/server";
import { saveLeadFeedback } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      groupId?: string;
      postId?: string;
      rating?: "GOOD" | "BAD";
      note?: string;
    };

    if (
      !body.groupId ||
      !body.postId ||
      (body.rating !== "GOOD" && body.rating !== "BAD")
    ) {
      return NextResponse.json(
        { success: false, message: "Thông tin đánh giá không hợp lệ" },
        { status: 400 },
      );
    }

    const post = await saveLeadFeedback(
      body.groupId,
      body.postId,
      body.rating,
      body.note ?? "",
    );
    return NextResponse.json({
      success: true,
      message: "Đã lưu phản hồi",
      data: post,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể lưu phản hồi";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
