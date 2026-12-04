"use client";

import { useEffect, useState } from "react";
import AppNav from "@/components/app-nav";

type FacebookGroup = {
  id: string;
  name: string;
  url: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt?: string;
};

export default function GroupsPage() {
  const [groups, setGroups] = useState<FacebookGroup[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Tải danh sách nhóm
  async function loadGroups() {
    try {
      setLoading(true);

      const response = await fetch("/api/groups", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể tải danh sách nhóm");
      }

      setGroups(result.data);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Có lỗi khi tải danh sách nhóm",
      );
    } finally {
      setLoading(false);
    }
  }

  // Tải dữ liệu lần đầu
  useEffect(() => {
    const controller = new AbortController();

    async function fetchInitialGroups() {
      try {
        const response = await fetch("/api/groups", {
          cache: "no-store",
          signal: controller.signal,
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Không thể tải danh sách nhóm");
        }

        setGroups(result.data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Có lỗi khi tải danh sách nhóm",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void fetchInitialGroups();

    return () => controller.abort();
  }, []);

  // Thêm nhóm
  async function handleAddGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!name.trim() || !url.trim()) {
      setError("Vui lòng nhập tên nhóm và đường dẫn Facebook");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch("/api/groups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          url: url.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể thêm nhóm");
      }

      setName("");
      setUrl("");
      setMessage("Đã thêm nhóm Facebook thành công");

      await loadGroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể thêm nhóm");
    } finally {
      setSaving(false);
    }
  }

  // Xóa nhóm
  async function handleDeleteGroup(group: FacebookGroup) {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa nhóm "${group.name}"?`,
    );

    if (!confirmed) return;

    setMessage("");
    setError("");

    try {
      const response = await fetch(
        `/api/groups?id=${encodeURIComponent(group.id)}`,
        { method: "DELETE" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể xóa nhóm");
      }

      setMessage("Đã xóa nhóm Facebook");

      await loadGroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa nhóm");
    }
  }

  async function handleToggleStatus(group: FacebookGroup) {
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/groups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: group.id,
          status: group.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể cập nhật trạng thái nhóm");
      }
      setMessage(result.message);
      await loadGroups();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể cập nhật trạng thái nhóm",
      );
    }
  }

  return (
    <>
      <AppNav />
      <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">
       <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <p className="text-sm font-medium text-emerald-600">
            FACEBOOK LEAD FINDER
          </p>
          <h1 className="mt-1 text-3xl font-bold">Quản lý nhóm Facebook</h1>
          <p className="mt-2 text-sm text-slate-500">
            Thêm các nhóm phù hợp với ngành đang hoạt động và quản lý trạng thái đồng bộ.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">Thêm nhóm Facebook</h2>

          <form onSubmit={handleAddGroup} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">Tên nhóm</label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ví dụ: Hội tìm phòng trọ TP.HCM"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Đường dẫn nhóm Facebook
              </label>
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://www.facebook.com/groups/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Đang lưu..." : "Thêm nhóm"}
            </button>
          </form>

          <p className="mt-3 text-xs text-slate-500">
            Bài đăng cho thuê hoặc quảng cáo môi giới sẽ không được tính là Lead.
          </p>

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
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 p-5">
            <div>
              <h2 className="text-lg font-semibold">Danh sách nhóm</h2>
              <p className="mt-1 text-sm text-slate-500">
                Tổng cộng {groups.length} nhóm đã lưu
              </p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadGroups()}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? "Đang tải..." : "Làm mới"}
            </button>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Đang tải danh sách...
            </div>
          ) : groups.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-medium text-slate-700">
                Chưa có nhóm Facebook nào
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Nhập tên và đường dẫn nhóm ở phía trên để bắt đầu.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {groups.map((group) => (
                <div
                  key={group.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{group.name}</h3>

                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          group.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {group.status === "ACTIVE"
                          ? "Đang hoạt động"
                          : "Đã tắt"}
                      </span>
                    </div>

                    <a
                      href={group.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 block truncate text-sm text-blue-600 hover:underline"
                    >
                      {group.url}
                    </a>

                    {group.createdAt && (
                      <p className="mt-1 text-xs text-slate-400">
                        Đã thêm:{" "}
                        {new Date(group.createdAt).toLocaleString("vi-VN")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(group)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"
                    >
                      {group.status === "ACTIVE" ? "Tạm tắt" : "Kích hoạt"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteGroup(group)}
                      className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      Xóa nhóm
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
       </div>
      </main>
    </>
  );
}
