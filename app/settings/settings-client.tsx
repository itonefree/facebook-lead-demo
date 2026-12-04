"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  industryCode: string;
  industryName: string;
  aiProvider: string;
  leadThreshold: number;
  availableIndustries: Array<{ code: string; name: string }>;
};

export default function SettingsClient({
  industryCode,
  industryName,
  aiProvider,
  leadThreshold,
  availableIndustries,
}: Props) {
  const router = useRouter();
  const [selectedIndustryCode, setSelectedIndustryCode] =
    useState(industryCode);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function saveSettings() {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeIndustryCode: selectedIndustryCode }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể lưu cấu hình");
      }
      setMessage(result.message);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu cấu hình");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <p className="text-sm font-semibold text-emerald-700">CẤU HÌNH DEMO</p>
          <h1 className="mt-1 text-3xl font-bold">Ngành nghề & AI</h1>
          <p className="mt-2 text-sm text-slate-500">
            Chọn ngành đã đăng ký trong Industry Profile Registry. Các profile mở rộng dùng chung AI Core.
          </p>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Ngành đang sử dụng</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="industry" className="mb-1 block text-sm font-medium">Ngành nghề</label>
              <select
                id="industry"
                value={selectedIndustryCode}
                onChange={(event) =>
                  setSelectedIndustryCode(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-700"
              >
                {availableIndustries.map((industry) => (
                  <option key={industry.code} value={industry.code}>
                    {industry.code} — {industry.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-sm font-medium">Provider AI</p>
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm">{aiProvider}</p>
            </div>
          </div>
          <div className="mt-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
            <p><strong>Mục tiêu:</strong> phân loại bài viết theo Industry Profile đang hoạt động.</p>
            <p className="mt-1"><strong>Ngưỡng Lead:</strong> {leadThreshold}/100.</p>
            <p className="mt-1"><strong>Trạng thái ngành:</strong> {industryName} đang hoạt động.</p>
          </div>
          <button
            type="button"
            onClick={() => void saveSettings()}
            disabled={saving}
            className="mt-4 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {saving
              ? "Đang lưu..."
              : `Lưu cấu hình ${selectedIndustryCode}`}
          </button>
          {message && <p role="status" className="mt-3 text-sm text-emerald-700">{message}</p>}
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </section>
      </div>
    </main>
  );
}
