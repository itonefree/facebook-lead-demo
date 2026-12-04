import { NextResponse } from "next/server";
import {
  getGroups,
  addPosts,
  type FacebookPost,
} from "@/lib/storage";
import { fetchFacebookGroupPosts } from "@/lib/socialapis";
import { classifyLead } from "@/lib/ai/ai.classifier";
import { getAIProvider } from "@/lib/ai/ai.provider";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      groupId?: string;
      limit?: number;
    };

    if (!body.groupId) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn nhóm Facebook" },
        { status: 400 },
      );
    }

    const groups = await getGroups();
    const group = groups.find(
      (item) => item.id === body.groupId && item.status === "ACTIVE",
    );

    if (!group) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy nhóm hoặc nhóm đang tắt" },
        { status: 404 },
      );
    }

    const requestedLimit = Number(body.limit ?? 5);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(10, Math.max(1, Math.floor(requestedLimit)))
      : 5;

    // Gọi SocialAPIs lấy bài viết từ nhóm
    const result = await fetchFacebookGroupPosts(group.url, limit);

    // API có phản hồi nhưng chưa tìm thấy bài viết
    if (result.posts.length === 0) {
      return NextResponse.json({
        success: true,
        message:
          "SocialAPIs đã phản hồi nhưng chưa tìm thấy bài viết. Cần kiểm tra dữ liệu trả về từ nhà cung cấp.",
        fetchedCount: 0,
        matchedCount: 0,
        savedCount: 0,
        providerResponse: result.raw,
      });
    }

    // Phân loại bài viết bằng AI
    const classifications = await Promise.all(
      result.posts.map(async (post) => {
        const aiClassification = await classifyLead(post.content);
        return { post, aiClassification };
      }),
    );

    const matchedPosts: FacebookPost[] = classifications
      .filter(({ aiClassification }) =>
        aiClassification.isLead &&
        aiClassification.confidence >= 0.6
      )
      .map(({ post, aiClassification }) => ({
        id: post.id,
        groupId: group.id,
        groupName: group.name,
        content: post.content,
        postUrl: post.postUrl,
        createdAt: post.createdAt || new Date().toISOString(),
        matchedKeywords: [],
        aiClassification,
      }));

    // Lưu bài viết đã lọc vào posts.json
    const savedCount = await addPosts(matchedPosts);

    return NextResponse.json({
      success: true,
      message: "Đã hoàn tất lấy và phân loại bài viết bằng AI",
      group: {
        id: group.id,
        name: group.name,
      },
      fetchedCount: result.posts.length,
      matchedCount: matchedPosts.length,
      savedCount,
      aiProvider: getAIProvider().name,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể lấy bài viết";

    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
