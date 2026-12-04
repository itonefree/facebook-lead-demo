"use client";

import { useState } from "react";
import Link from "next/link";
import type { DashboardSummary } from "@/lib/dashboard-service";

type Props = { initialSummary: DashboardSummary };

function formatDate(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function DashboardClient({ initialSummary }: Props) {
  const [summary, setSummary] = useState(initialSummary);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể tải dashboard");
      }
      setSummary(result.data as DashboardSummary);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Không thể tải dashboard",
      );
    } finally {
      setLoading(false);
    }
  }

  const cards = [
    { label: "Bài gốc RENTAL", value: summary.originalPostCount, color: "text-slate-900" },
    { label: "Đã phân loại AI", value: summary.classifiedCount, color: "text-blue-700" },
    { label: "Lead tiềm năng", value: summary.potentialLeadCount, color: "text-emerald-700" },
    { label: "Chưa chắc chắn", value: summary.uncertainCount, color: "text-amber-700" },
  ];
  const maxDailyPosts = Math.max(
    1,
    ...summary.dailyActivity.map((item) => item.posts),
  );

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold tracking-wide text-emerald-700">
              NGÀNH ĐANG KÍCH HOẠT · {summary.industryCode}
            </p>
            <h1 className="mt-1 text-3xl font-bold">Dashboard {summary.industryName}</h1>
            <p className="mt-2 text-sm text-slate-500">
              Thống kê từ bài viết đã đồng bộ và lưu trong hệ thống.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-60"
          >
            {loading ? "Đang làm mới..." : "Làm mới dữ liệu"}
          </button>
        </header>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <article key={card.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{card.label}</p>
              <p className={`mt-2 text-3xl font-bold ${card.color}`}>{card.value}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
          <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Hoạt động 7 ngày</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Bài gốc và Lead theo thời điểm đồng bộ thực tế
                </p>
              </div>
              <div className="flex gap-4 text-xs text-slate-500">
                <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-400" />Bài gốc</span>
                <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />Lead</span>
              </div>
            </div>
            {summary.originalPostCount === 0 ? (
              <div className="mt-6 rounded-lg bg-slate-50 p-8 text-center text-sm text-slate-500">
                Chưa có dữ liệu RENTAL. Thêm nhóm phù hợp và đồng bộ bài viết để bắt đầu.
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-7 gap-3">
                {summary.dailyActivity.map((item) => (
                  <div key={item.date} className="flex min-w-0 flex-col items-center gap-2">
                    <div className="flex h-36 w-full items-end justify-center gap-1 rounded-md bg-slate-50 px-1 pb-1">
                      <div
                        title={`${item.posts} bài`}
                        className="w-2/5 rounded-t bg-slate-400"
                        style={{ height: `${Math.max(3, (item.posts / maxDailyPosts) * 100)}%` }}
                      />
                      <div
                        title={`${item.leads} lead`}
                        className="w-2/5 rounded-t bg-emerald-500"
                        style={{ height: `${Math.max(3, (item.leads / maxDailyPosts) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {new Date(`${item.date}T12:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Tổng quan vận hành</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Nhóm đang hoạt động</span>
                <strong>{summary.activeGroups}</strong>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Phản hồi Lead tốt</span>
                <strong className="text-emerald-700">{summary.goodFeedbackCount}</strong>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Phản hồi Lead xấu</span>
                <strong className="text-red-700">{summary.badFeedbackCount}</strong>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Kiểm thử AI RENTAL</span>
                <strong className={summary.aiValidationPassed ? "text-emerald-700" : "text-amber-700"}>
                  {summary.aiValidationPassed ? "Đạt" : "Chưa đạt"}
                </strong>
              </div>
              {summary.aiValidationPassed && summary.aiValidationAt && (
                <p className="text-right text-xs text-slate-400">
                  {formatDate(summary.aiValidationAt)}
                </p>
              )}
              <Link href="/posts" className="inline-flex rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800">
                Mở quản lý Lead & đồng bộ
              </Link>
            </div>
          </article>
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div>
                <h2 className="text-lg font-semibold">Lead mới nhất</h2>
                <p className="text-sm text-slate-500">Chỉ hiển thị RENTAL, không có dữ liệu mẫu</p>
              </div>
              <Link href="/posts" className="text-sm font-semibold text-emerald-700 hover:underline">Xem tất cả</Link>
            </div>
            {summary.recentLeads.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">Chưa có Lead được xác nhận.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.recentLeads.map((post) => (
                  <article key={`${post.groupId}:${post.id}`} className="p-4">
                    <div className="flex justify-between gap-3">
                      <p className="text-sm font-semibold text-emerald-800">{post.groupName}</p>
                      <span className="shrink-0 text-xs font-semibold text-emerald-700">
                        {post.aiClassification && "leadScore" in post.aiClassification
                          ? `${post.aiClassification.leadScore}/100`
                          : ""}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm text-slate-700">{post.content}</p>
                  </article>
                ))}
              </div>
            )}
          </article>

          <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5">
              <h2 className="text-lg font-semibold">Lịch sử đồng bộ</h2>
              <p className="text-sm text-slate-500">Trạng thái gần nhất từ SocialAPIs và AI</p>
            </div>
            {summary.recentSyncRuns.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">Chưa có lần đồng bộ nào.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.recentSyncRuns.map((run) => (
                  <div key={run.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{run.groupName}</p>
                        <p className="mt-1 text-xs text-slate-500">{formatDate(run.finishedAt)}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        run.status === "SUCCESS" ? "bg-emerald-50 text-emerald-700" :
                        run.status === "PARTIAL" ? "bg-amber-50 text-amber-700" :
                        "bg-red-50 text-red-700"
                      }`}>
                        {run.status === "SUCCESS" ? "Thành công" : run.status === "PARTIAL" ? "Một phần" : "Lỗi"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      {run.fetchedCount} bài · {run.leadCount} Lead · {run.savedCount} bài mới
                    </p>
                    {run.error && <p className="mt-2 text-xs text-red-700">{run.error}</p>}
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>
      </div>
    </main>
  );
}
