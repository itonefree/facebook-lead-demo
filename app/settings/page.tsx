import { Suspense } from "react";
import AppNav from "@/components/app-nav";
import SettingsClient from "./settings-client";
import { getAppSettings } from "@/lib/storage";
import { getIndustry, INDUSTRY_REGISTRY } from "@/lib/industry-config";
import { getAIProvider } from "@/lib/ai/ai.provider";

export default function SettingsPage() {
  return (
    <>
      <AppNav />
      <Suspense fallback={<SettingsLoading />}>
        <SettingsData />
      </Suspense>
    </>
  );
}

async function SettingsData() {
  const settings = await getAppSettings();
  const industry = getIndustry(settings.activeIndustryCode);
  const provider = getAIProvider();

  return (
    <SettingsClient
      industryCode={industry.code}
      industryName={industry.name}
      aiProvider={provider.name}
      leadThreshold={industry.leadThreshold}
      availableIndustries={Object.values(INDUSTRY_REGISTRY).map(
        ({ code, name }) => ({ code, name }),
      )}
    />
  );
}

function SettingsLoading() {
  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-4xl animate-pulse space-y-4">
        <div className="h-8 w-48 rounded bg-slate-200" />
        <div className="h-52 rounded-xl bg-white" />
      </div>
    </main>
  );
}
