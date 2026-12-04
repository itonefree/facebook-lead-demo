import { NextResponse } from "next/server";
import {
  addPosts,
  appendSyncRun,
  getAppSettings,
  getGroups,
  hasValidAIValidation,
  type FacebookPost,
  type SyncRun,
} from "@/lib/storage";
import type { AIClassificationBatchResult } from "@/lib/ai/ai.types";
import { fetchFacebookGroupPosts } from "@/lib/socialapis";
import {
  getAIProvider,
  getAIProviderIdentity,
} from "@/lib/ai/ai.provider";
import { AI_BATCH_SIZE } from "@/lib/ai/ai.batch";
import { getIndustry } from "@/lib/industry-config";

export async function POST(request: Request) {
  let body: { groupId?: string; limit?: number };
  try {
    body = (await request.json()) as { groupId?: string; limit?: number };
  } catch {
    return NextResponse.json(
      { success: false, message: "Dữ liệu yêu cầu không hợp lệ" },
      { status: 400 },
    );
  }

  if (!body.groupId) {
    return NextResponse.json(
      { success: false, message: "Vui lòng chọn nhóm Facebook" },
      { status: 400 },
    );
  }

  const settings = await getAppSettings();
  const industry = getIndustry(settings.activeIndustryCode);
  const groups = await getGroups();
  const group = groups.find(
    (item) =>
      item.id === body.groupId &&
      item.status === "ACTIVE" &&
      (item.industryCode
        ? item.industryCode === industry.code
        : industry.code === "RENTAL"),
  );
  if (!group) {
    return NextResponse.json(
      { success: false, message: "Không tìm thấy nhóm hoặc nhóm đang tắt" },
      { status: 404 },
    );
  }

  const startedAt = new Date().toISOString();
  const requestedLimit = Number(body.limit ?? 5);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(10, Math.max(1, Math.floor(requestedLimit)))
    : 5;
  let fetchedCount = 0;
  let classifiedCount = 0;
  let leadCount = 0;
  let savedCount = 0;
  let aiBatchCount = 0;
  let aiRequestCount = 0;
  let classificationDurationMs = 0;
  let duplicateCount = 0;

  try {
    if (
      !(await hasValidAIValidation(
        getAIProviderIdentity(industry.code),
        industry.code,
      ))
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            `Hãy chạy kiểm thử AI ${industry.code} thành công trước khi đồng bộ SocialAPIs.`,
        },
        { status: 409 },
      );
    }

    const provider = getAIProvider();
    const result = await fetchFacebookGroupPosts(group.url, limit);
    fetchedCount = result.posts.length;
    const seenPostIds = new Set<string>();
    const sourcePosts = result.posts.filter((post) => {
      if (seenPostIds.has(post.id)) {
        duplicateCount += 1;
        return false;
      }
      seenPostIds.add(post.id);
      return true;
    });

    const classifiedPosts: FacebookPost[] = [];
    const errors: string[] = [];

    for (let offset = 0; offset < sourcePosts.length; offset += AI_BATCH_SIZE) {
      const batch = sourcePosts.slice(offset, offset + AI_BATCH_SIZE);
      aiBatchCount += 1;
      const batchStartedAt = Date.now();
      let batchResults: AIClassificationBatchResult[];
      let batchError: string | undefined;
      try {
        aiRequestCount += batch.length;
        batchResults = await provider.classifyBatch(
          batch.map(({ id, content }) => ({ id, content })),
          industry,
        );
      } catch (error) {
        batchError =
          error instanceof Error ? error.message : "Lỗi phân loại batch";
        batchResults = [];
      }
      classificationDurationMs += Date.now() - batchStartedAt;

      const batchIds = new Set(batch.map((post) => post.id));
      const resultsById = new Map<
        string,
        (typeof batchResults)[number]
      >();
      let invalidBatch = false;
      for (const result of batchResults) {
        if (!batchIds.has(result.id) || resultsById.has(result.id)) {
          invalidBatch = true;
          continue;
        }
        resultsById.set(result.id, result);
      }

      for (const post of batch) {
        const batchResult = invalidBatch
          ? undefined
          : resultsById.get(post.id);
        let aiClassification =
          batchResult?.success ? batchResult.classification : undefined;
        const itemErrors = [
          batchError,
          invalidBatch
            ? "Provider trả về ID thiếu, trùng hoặc không thuộc batch"
            : undefined,
          batchResult && !batchResult.success ? batchResult.error : undefined,
        ].filter((message): message is string => Boolean(message));

        if (!aiClassification) {
          const retryStartedAt = Date.now();
          let retrySucceeded = false;
          aiRequestCount += 1;
          try {
            aiClassification = await provider.classifyLead(
              post.content,
              industry,
            );
            if (aiClassification.industryCode !== industry.code) {
              throw new Error(
                `AI trả kết quả ngành ${aiClassification.industryCode}, cần ${industry.code}`,
              );
            }
            retrySucceeded = true;
          } catch (error) {
            itemErrors.push(
              error instanceof Error
                ? `Thử lại riêng: ${error.message}`
                : "Thử lại riêng: lỗi AI không xác định",
            );
          } finally {
            const retryDurationMs = Date.now() - retryStartedAt;
            classificationDurationMs += retryDurationMs;
            console.info("AI sync retry completed", {
              provider: provider.name,
              industry: industry.code,
              id: post.id,
              durationMs: retryDurationMs,
              success: retrySucceeded,
            });
          }
        }

        if (aiClassification) {
          classifiedCount += 1;
          if (
            aiClassification.classification === "POTENTIAL_LEAD" &&
            aiClassification.leadScore >= industry.leadThreshold
          ) {
            leadCount += 1;
          }
          classifiedPosts.push({
            id: post.id,
            groupId: group.id,
            groupName: group.name,
            content: post.content,
            postUrl: post.postUrl,
            createdAt: post.createdAt,
            syncedAt: new Date().toISOString(),
            matchedKeywords: [],
            industryCode: industry.code,
            aiClassification,
          });
        } else {
          const message = itemErrors.join("; ") || "Không có kết quả AI";
          errors.push(`${post.id}: ${message}`);
          classifiedPosts.push({
            id: post.id,
            groupId: group.id,
            groupName: group.name,
            content: post.content,
            postUrl: post.postUrl,
            createdAt: post.createdAt,
            syncedAt: new Date().toISOString(),
            matchedKeywords: [],
            industryCode: industry.code,
            classificationError: message,
          });
        }
      }
    }

    savedCount = await addPosts(classifiedPosts);
    const status: SyncRun["status"] =
      errors.length === 0
        ? "SUCCESS"
        : classifiedCount > 0
          ? "PARTIAL"
          : "ERROR";
    const finishedAt = new Date().toISOString();
    const run: SyncRun = {
      id: `${group.id}-${Date.now()}`,
      groupId: group.id,
      groupName: group.name,
      industryCode: industry.code,
      status,
      startedAt,
      finishedAt,
      fetchedCount,
      classifiedCount,
      leadCount,
      savedCount,
      aiBatchCount,
      aiRequestCount,
      classificationDurationMs,
      ...(errors.length > 0
        ? { error: errors.slice(0, 5).join(" | ") }
        : {}),
    };
    await appendSyncRun(run);

    return NextResponse.json(
      {
        success: status !== "ERROR",
        message:
          status === "SUCCESS"
            ? `Đồng bộ và phân loại ${industry.code} hoàn tất`
            : status === "PARTIAL"
              ? `Đã lưu bài gốc; có ${errors.length} bài chưa phân loại được`
              : `Đã lưu bài gốc nhưng AI không phân loại được bài nào: ${errors[0]}`,
        group: { id: group.id, name: group.name },
        industryCode: industry.code,
        aiProvider: provider.name,
        fetchedCount,
        duplicateCount,
        classifiedCount,
        matchedCount: leadCount,
        savedCount,
        aiBatchCount,
        aiRequestCount,
        classificationDurationMs,
        errors,
      },
      { status: status === "ERROR" ? 502 : 200 },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Lỗi đồng bộ không xác định";
    const run: SyncRun = {
      id: `${group.id}-${Date.now()}`,
      groupId: group.id,
      groupName: group.name,
      industryCode: industry.code,
      status: "ERROR",
      startedAt,
      finishedAt: new Date().toISOString(),
      fetchedCount,
      classifiedCount,
      leadCount,
      savedCount,
      aiBatchCount,
      aiRequestCount,
      classificationDurationMs,
      error: message,
    };
    try {
      await appendSyncRun(run);
    } catch (historyError) {
      console.error("Không thể lưu lịch sử đồng bộ:", historyError);
    }

    return NextResponse.json(
      { success: false, message, fetchedCount, classifiedCount, savedCount },
      { status: 500 },
    );
  }
}
