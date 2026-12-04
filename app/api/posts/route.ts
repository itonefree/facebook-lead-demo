import { NextResponse } from "next/server";
import { getAppSettings, getPosts } from "@/lib/storage";
import { getIndustry } from "@/lib/industry-config";
import { isLeadClassification } from "@/lib/ai/ai.types";

export async function GET() {
  try {
    const settings = await getAppSettings();
    const industry = getIndustry(settings.activeIndustryCode);
    const storedPosts = await getPosts();
    const posts = storedPosts.filter(
      (post) =>
        post.industryCode === industry.code ||
        (isLeadClassification(post.aiClassification) &&
          post.aiClassification.industryCode === industry.code),
    );

    return NextResponse.json({
      success: true,
      total: posts.length,
      leadTotal: posts.filter(
        (post) =>
          isLeadClassification(post.aiClassification) &&
          post.aiClassification.classification === "POTENTIAL_LEAD" &&
          post.aiClassification.leadScore >= industry.leadThreshold,
      ).length,
      data: posts,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể lấy bài viết";

    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
