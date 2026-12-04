"use client";

import { useMemo, useState } from "react";
import type { FacebookGroup, FacebookPost } from "@/lib/storage";
import type { LeadClassification } from "@/lib/ai/ai.types";
import type { IndustryConfig } from "@/lib/industry-config";

type Props = {
  initialGroups: FacebookGroup[];
  initialPosts: FacebookPost[];
  initialAiValidated: boolean;
  leadThreshold: number;
  extractionFields: IndustryConfig["extractionFields"];
  industryCode: string;
  industryName: string;
};

type StatusFilter = "POTENTIAL_LEAD" | "UNCERTAIN" | "NOT_RELEVANT" | "ALL";

type FetchResult = {
  success: boolean;
  message?: string;
  fetchedCount?: number;
  classifiedCount?: number;
  matchedCount?: number;
  savedCount?: number;
  errors?: string[];
};

type ValidationResult = {
  success: boolean;
  message?: string;
  passedCount?: number;
  totalCount?: number;
  results?: Array<{ id: string; passed: boolean; error?: string }>;
};

function isLeadClassification(
  classification: FacebookPost["aiClassification"],
): classification is LeadClassification {
  return Boolean(
    classification &&
    "classification" in classification &&
    "leadScore" in classification,
  );
}

function postKey(post: FacebookPost) {
  return `${post.groupId}:${post.id}`;
}

function formatDate(value?: string) {
  if (!value) return "Nguồn không cung cấp thời gian";
  return new Date(value).toLocaleString("vi-VN");
}

export default function PostsClient({
  initialGroups,
  initialPosts,
  initialAiValidated,
  leadThreshold,
  extractionFields,
  industryCode,
  industryName,
}: Props) {
  const [groups] = useState(initialGroups);
  const [posts, setPosts] = useState(initialPosts);
  const [selectedGroupId, setSelectedGroupId] = useState(
    initialGroups.find((group) => group.status === "ACTIVE")?.id ?? "",
  );
  const [limit, setLimit] = useState("5");
  const [filter, setFilter] = useState<StatusFilter>("POTENTIAL_LEAD");
  const [aiValidated, setAiValidated] = useState(initialAiValidated);
  const [loading, setLoading] = useState(false);
  const [testingAI, setTestingAI] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savingFeedback, setSavingFeedback] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [stats, setStats] = useState<FetchResult | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  const activeGroups = groups.filter((group) => group.status === "ACTIVE");
  const filteredPosts = useMemo(
    () =>
      posts.filter((post) => {
        const classification = post.aiClassification;
        if (!isLeadClassification(classification)) {
          return filter === "ALL";
        }
        if (filter === "ALL") return true;
        if (filter === "POTENTIAL_LEAD") {
          return (
            classification.classification === "POTENTIAL_LEAD" &&
            classification.leadScore >= leadThreshold
          );
        }
        return classification.classification === filter;
      }),
    [filter, leadThreshold, posts],
  );

  async function refreshPosts() {
    const response = await fetch("/api/posts", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Không thể tải bài viết");
    }
    setPosts(result.data as FacebookPost[]);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError("");
    try {
      await refreshPosts();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Không thể tải bài viết",
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function handleTestAI() {
    setTestingAI(true);
    setMessage("");
    setError("");
    setValidation(null);
    try {
      const response = await fetch("/api/ai/test", { method: "POST" });
      const result = (await response.json()) as ValidationResult;
      setValidation(result);
      setAiValidated(response.ok && result.success);
      if (!response.ok || !result.success) {
        setError(
          result.message ||
            `AI chưa vượt qua kiểm thử ${industryCode}`,
        );
      } else {
        setMessage(
          result.message ||
            `AI đã vượt qua kiểm thử ${industryCode}`,
        );
      }
    } catch (caught) {
      setAiValidated(false);
      setError(
        caught instanceof Error ? caught.message : "Không thể kiểm thử AI",
      );
    } finally {
      setTestingAI(false);
    }
  }

  async function handleSync() {
    setMessage("");
    setError("");
    setStats(null);

    if (!selectedGroupId) {
      setError("Vui lòng chọn nhóm Facebook đang hoạt động");
      return;
    }
    if (!aiValidated) {
      setError(
        `Hãy kiểm thử AI ${industryCode} thành công trước khi đồng bộ SocialAPIs.`,
      );
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: selectedGroupId,
          limit: Number(limit),
        }),
      });
      const result = (await response.json()) as FetchResult;
      setStats(result);
      try {
        await refreshPosts();
      } catch (refreshError) {
        const refreshMessage =
          refreshError instanceof Error
            ? refreshError.message
            : "Không thể làm mới bài viết";
        setError(`${result.message || "Đồng bộ hoàn tất"}; ${refreshMessage}`);
        return;
      }
      if (!response.ok || !result.success) {
        setError(result.message || "Đồng bộ không thành công");
      } else {
        setMessage(result.message || "Đồng bộ hoàn tất");
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Không thể đồng bộ bài viết",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleFeedback(post: FacebookPost, rating: "GOOD" | "BAD") {
    const key = postKey(post);
    setSavingFeedback(key);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/posts/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: post.groupId,
          postId: post.id,
          rating,
          note: notes[key] ?? post.feedback?.note ?? "",
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể lưu đánh giá Lead");
      }
      setPosts((current) =>
        current.map((item) =>
          postKey(item) === key ? (result.data as FacebookPost) : item,
        ),
      );
      setMessage(rating === "GOOD" ? "Đã lưu Lead tốt" : "Đã lưu Lead xấu");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Không thể lưu đánh giá Lead",
      );
    } finally {
      setSavingFeedback("");
    }
  }

  const counts = {
    POTENTIAL_LEAD: posts.filter(
      (post) =>
        isLeadClassification(post.aiClassification) &&
        post.aiClassification.classification === "POTENTIAL_LEAD" &&
        post.aiClassification.leadScore >= leadThreshold,
    ).length,
    UNCERTAIN: posts.filter(
      (post) =>
        isLeadClassification(post.aiClassification) &&
        post.aiClassification.classification === "UNCERTAIN",
    ).length,
    NOT_RELEVANT: posts.filter(
      (post) =>
        isLeadClassification(post.aiClassification) &&
        post.aiClassification.classification === "NOT_RELEVANT",
    ).length,
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold text-emerald-700">
              {industryCode} · {industryName.toUpperCase()}
            </p>
            <h1 className="mt-1 text-3xl font-bold">Leads & bài viết</h1>
            <p className="mt-2 text-sm text-slate-500">
              AI phân biệt người tìm thuê với chủ nhà và môi giới.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-60"
          >
            {refreshing ? "Đang tải..." : "Làm mới"}
          </button>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="text-lg font-semibold">
                Kiểm thử AI trước khi đồng bộ
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-500">
                {`Chạy 7 tình huống ${industryCode} với Ollama/provider hiện tại.`}
                SocialAPIs chỉ được gọi sau khi toàn bộ kiểm thử đạt.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleTestAI()}
              disabled={testingAI || loading}
              className="shrink-0 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            >
              {testingAI
                ? "Đang kiểm thử AI..."
                : `Kiểm thử AI ${industryCode}`}
            </button>
          </div>
          <p
            className={`mt-3 text-sm font-medium ${aiValidated ? "text-emerald-700" : "text-amber-700"}`}
          >
            {aiValidated
              ? "AI đã đạt kiểm thử; có thể đồng bộ."
              : "Chưa có kết quả kiểm thử hợp lệ cho provider/ngành hiện tại."}
          </p>
          {validation && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {validation.results?.map((result) => (
                <div
                  key={result.id}
                  className={`rounded-lg p-3 text-xs ${result.passed ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}
                >
                  <p className="font-semibold">
                    {result.passed ? "Đạt" : "Chưa đạt"} · {result.id}
                  </p>
                  {result.error && <p className="mt-1">{result.error}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Đồng bộ bài viết gốc</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_auto] md:items-end">
            <div>
              <label htmlFor="group" className="mb-1 block text-sm font-medium">
                Nhóm Facebook
              </label>
              <select
                id="group"
                value={selectedGroupId}
                onChange={(event) => setSelectedGroupId(event.target.value)}
                disabled={activeGroups.length === 0 || loading}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100"
              >
                {activeGroups.length === 0 ? (
                  <option value="">Chưa có nhóm hoạt động</option>
                ) : (
                  activeGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label htmlFor="limit" className="mb-1 block text-sm font-medium">
                Số bài mỗi lần
              </label>
              <select
                id="limit"
                value={limit}
                onChange={(event) => setLimit(event.target.value)}
                disabled={loading}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
              >
                {[3, 5, 7, 10].map((value) => (
                  <option key={value} value={value}>
                    {value} bài
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleSync()}
              disabled={
                loading ||
                testingAI ||
                !aiValidated ||
                activeGroups.length === 0
              }
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Đang đồng bộ & phân loại..." : "Đồng bộ SocialAPIs"}
            </button>
          </div>
          {activeGroups.length === 0 && (
            <p className="mt-3 text-sm text-slate-500">
              Cần thêm nhóm Facebook trước.{" "}
              <a
                className="font-semibold text-emerald-700 underline"
                href="/groups"
              >
                Quản lý nhóm
              </a>
            </p>
          )}
          {message && (
            <p
              role="status"
              className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"
            >
              {message}
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          {stats && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Bài nhận được" value={stats.fetchedCount ?? 0} />
              <Stat label="AI phân loại" value={stats.classifiedCount ?? 0} />
              <Stat label="Lead đạt ngưỡng" value={stats.matchedCount ?? 0} />
              <Stat label="Bài gốc lưu mới" value={stats.savedCount ?? 0} />
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <h2 className="text-lg font-semibold">
                  Danh sách {industryCode}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {posts.length} bài gốc; {counts.POTENTIAL_LEAD} Lead đạt
                  ngưỡng {leadThreshold}/100.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <FilterButton
                  active={filter === "POTENTIAL_LEAD"}
                  onClick={() => setFilter("POTENTIAL_LEAD")}
                >
                  Leads ({counts.POTENTIAL_LEAD})
                </FilterButton>
                <FilterButton
                  active={filter === "UNCERTAIN"}
                  onClick={() => setFilter("UNCERTAIN")}
                >
                  Chưa chắc ({counts.UNCERTAIN})
                </FilterButton>
                <FilterButton
                  active={filter === "NOT_RELEVANT"}
                  onClick={() => setFilter("NOT_RELEVANT")}
                >
                  Không liên quan ({counts.NOT_RELEVANT})
                </FilterButton>
                <FilterButton
                  active={filter === "ALL"}
                  onClick={() => setFilter("ALL")}
                >
                  Tất cả bài gốc
                </FilterButton>
              </div>
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-slate-700">
                {posts.length === 0
                  ? `Chưa có dữ liệu ${industryCode}`
                  : "Không có bài ở bộ lọc này"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {posts.length === 0
                  ? "Kiểm thử AI rồi đồng bộ nhóm Facebook để lưu bài gốc và kết quả phân loại."
                  : "Đổi bộ lọc để xem các bài đã phân loại khác."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredPosts.map((post) => (
                <PostCard
                  key={postKey(post)}
                  post={post}
                  note={notes[postKey(post)] ?? post.feedback?.note ?? ""}
                  threshold={leadThreshold}
                  extractionFields={extractionFields}
                  saving={savingFeedback === postKey(post)}
                  onNoteChange={(value) =>
                    setNotes((current) => ({
                      ...current,
                      [postKey(post)]: value,
                    }))
                  }
                  onFeedback={(rating) => void handleFeedback(post, rating)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-3 py-2 text-xs font-semibold ${
        active
          ? "bg-emerald-700 text-white"
          : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

function PostCard({
  post,
  note,
  threshold,
  extractionFields,
  saving,
  onNoteChange,
  onFeedback,
}: {
  post: FacebookPost;
  note: string;
  threshold: number;
  extractionFields: IndustryConfig["extractionFields"];
  saving: boolean;
  onNoteChange: (value: string) => void;
  onFeedback: (rating: "GOOD" | "BAD") => void;
}) {
  const classification = post.aiClassification;
  const hasClassification = isLeadClassification(classification);
  const confirmedLead =
    hasClassification &&
    classification.classification === "POTENTIAL_LEAD" &&
    classification.leadScore >= threshold;

  return (
    <article className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-emerald-800">
            {post.groupName}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Đồng bộ {formatDate(post.syncedAt ?? post.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasClassification ? (
            <>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  classification.classification === "POTENTIAL_LEAD"
                    ? "bg-emerald-50 text-emerald-800"
                    : classification.classification === "UNCERTAIN"
                      ? "bg-amber-50 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                }`}
              >
                {classification.classification === "POTENTIAL_LEAD"
                  ? "Lead tiềm năng"
                  : classification.classification === "UNCERTAIN"
                    ? "Chưa chắc chắn"
                    : "Không liên quan"}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {classification.leadScore}/100
              </span>
            </>
          ) : post.classificationError ? (
            <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
              AI lỗi
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              Chưa phân loại
            </span>
          )}
          {post.postUrl && (
            <a
              href={post.postUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-slate-50"
            >
              Bài gốc
            </a>
          )}
        </div>
      </div>

      <p className="mt-4 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-slate-700">
        {post.content || "(Bài viết không có nội dung văn bản)"}
      </p>

      {hasClassification && (
        <details className="mt-4 rounded-lg border border-slate-200">
          <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold text-slate-700">
            Chi tiết AI · {classification.industryCode}
          </summary>
          <div className="space-y-3 border-t border-slate-100 p-3">
            <p className="text-sm text-slate-600">{classification.reason}</p>
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
              {extractionFields.map((field) => {
                const value = classification.extracted[field.key];
                const displayValue = Array.isArray(value)
                  ? value.join(", ") || null
                  : value;
                return (
                  <div key={field.key} className="flex gap-2">
                    <dt className="shrink-0 text-slate-400">
                      {field.label}:
                    </dt>
                    <dd className="wrap-break-word text-slate-700">
                      {displayValue ?? "Chưa nêu"}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </details>
      )}
      {post.classificationError && (
        <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">
          Không thể phân loại: {post.classificationError}
        </p>
      )}

      {confirmedLead && (
        <div className="mt-4 rounded-lg bg-slate-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Phản hồi chất lượng Lead</p>
            {post.feedback && (
              <span
                className={`text-xs font-semibold ${post.feedback.rating === "GOOD" ? "text-emerald-700" : "text-red-700"}`}
              >
                Đã đánh dấu{" "}
                {post.feedback.rating === "GOOD" ? "Lead tốt" : "Lead xấu"}
              </span>
            )}
          </div>
          <textarea
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Ghi chú phản hồi (không bắt buộc)"
            className="mt-2 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => onFeedback("GOOD")}
              className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lead tốt"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => onFeedback("BAD")}
              className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lead xấu"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
