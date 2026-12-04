"use client";

import { useState } from "react";

type FacebookGroup = {
  id: string;
  name: string;
  url: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
};

type FacebookPost = {
  id: string;
  groupId: string;
  groupName: string;
  content: string;
  postUrl: string;
  createdAt: string;
  matchedKeywords: string[];
  aiClassification?: {
    isLead: boolean;
    confidence: number;
    reason: string;
    category: string;
  };
};

type Props = {
  initialGroups: FacebookGroup[];
  initialPosts: FacebookPost[];
};

type FetchResult = {
  success: boolean;
  message?: string;
  fetchedCount?: number;
  matchedCount?: number;
  savedCount?: number;
  aiProvider?: string;
};

export default function PostsClient({ initialGroups, initialPosts }: Props) {
  const [groups] = useState(initialGroups);
  const [posts, setPosts] = useState(initialPosts);
  const [selectedGroupId, setSelectedGroupId] = useState(
    initialGroups.find((group) => group.status === "ACTIVE")?.id ?? "",
  );
  const [limit, setLimit] = useState("5");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [stats, setStats] = useState<FetchResult | null>(null);

  const activeGroups = groups.filter((group) => group.status === "ACTIVE");

  async function refreshPosts() {
    const response = await fetch("/api/posts", {
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Không thể tải bài viết");
    }

    setPosts(result.data);
  }

  async function handleFetchPosts() {
    setMessage("");
    setError("");
    setStats(null);

    if (!selectedGroupId) {
      setError("Vui lòng chọn nhóm Facebook");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/fetch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          groupId: selectedGroupId,
          limit: Number(limit),
        }),
      });

      const result: FetchResult = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể lấy bài viết");
      }

      setStats(result);
      setMessage(result.message || "Đã hoàn tất lấy bài viết");

      await refreshPosts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi lấy bài viết",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <p className="text-sm font-medium text-emerald-600">
            FACEBOOK LEAD FINDER
          </p>
          <h1 className="mt-1 text-3xl font-bold">Bài viết tiềm năng</h1>
          <p className="mt-2 text-sm text-slate-500">
            Thu thập bài viết từ nhóm Facebook và tự động phân loại lead bằng AI.
          </p>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">
            Lấy bài viết từ Facebook
          </h2>

          {activeGroups.length === 0 ? (
            <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
              Bạn chưa có nhóm Facebook đang hoạt động. Hãy thêm nhóm tại trang
              quản lý nhóm trước.
              <a href="/groups" className="ml-1 font-semibold underline">
                Quản lý nhóm
              </a>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-[1fr_180px_auto] md:items-end">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Chọn nhóm Facebook
                </label>
                <select
                  value={selectedGroupId}
                  onChange={(event) => setSelectedGroupId(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-emerald-500"
                >
                  {activeGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Số bài viết cần lấy
                </label>
                <select
                  value={limit}
                  onChange={(event) => setLimit(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-emerald-500"
                >
                  <option value="3">3 bài</option>
                  <option value="5">5 bài</option>
                  <option value="7">7 bài</option>
                  <option value="10">10 bài</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => void handleFetchPosts()}
                disabled={loading}
                className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Đang lấy bài viết..." : "Lấy bài viết"}
              </button>
            </div>
          )}

          {message && (
            <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
              {message}
            </p>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {stats && (
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Đã lấy</p>
                <p className="mt-1 text-2xl font-bold">
                  {stats.fetchedCount ?? 0}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Lead AI phát hiện</p>
                <p className="mt-1 text-2xl font-bold">
                  {stats.matchedCount ?? 0}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Đã lưu mới</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">
                  {stats.savedCount ?? 0}
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 p-5">
            <div>
              <h2 className="text-lg font-semibold">
                Danh sách bài viết tiềm năng
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Tổng cộng {posts.length} bài viết đã lưu
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setError("");
                void refreshPosts().catch((err) => {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Không thể tải bài viết",
                  );
                });
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
            >
              Làm mới
            </button>
          </div>

          {posts.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-medium text-slate-700">
                Chưa có bài viết tiềm năng
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Chọn nhóm Facebook và bấm Lấy bài viết để bắt đầu.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {posts.map((post) => (
                <article key={`${post.groupId}-${post.id}`} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-emerald-700">
                        {post.groupName}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(post.createdAt).toLocaleString("vi-VN")}
                      </p>
                    </div>

                    {post.postUrl && (
                      <a
                        href={post.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-blue-600 hover:bg-slate-50"
                      >
                        Xem bài viết gốc
                      </a>
                    )}
                  </div>

                  <p className="mt-4 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-slate-700">
                    {post.content || "(Bài viết không có nội dung văn bản)"}
                  </p>

                  {post.matchedKeywords.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {post.matchedKeywords.map((keyword) => (
                        <span
                          key={keyword}
                          className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
                        >
                          {keyword}
                        </span>
                      ))}
                    </div>
                  )}

                  {post.aiClassification && (
                    <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">
                          Lead AI
                        </span>
                        <span className="text-xs font-medium text-emerald-800">
                          {post.aiClassification.category}
                        </span>
                        <span className="text-xs text-slate-500">
                          Độ tin cậy{" "}
                          {Math.round(post.aiClassification.confidence * 100)}%
                        </span>
                      </div>
                      {post.aiClassification.reason && (
                        <p className="mt-2 text-xs leading-5 text-slate-600">
                          {post.aiClassification.reason}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
