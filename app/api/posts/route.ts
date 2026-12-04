import { NextResponse } from "next/server";
import { getPosts } from "@/lib/storage";

export async function GET() {
  try {
    const posts = await getPosts();

    return NextResponse.json({
      success: true,
      total: posts.length,
      data: posts,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể lấy bài viết";

    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
