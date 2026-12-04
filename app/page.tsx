import { Suspense } from "react";
import AppNav from "@/components/app-nav";
import DashboardClient from "@/components/dashboard-client";
import { getDashboardSummary } from "@/lib/dashboard-service";

export default function Home() {
  return (
    <>
      <AppNav />
      <Suspense fallback={<PageLoading />}>
        <DashboardData />
      </Suspense>
    </>
  );
}

async function DashboardData() {
  const summary = await getDashboardSummary();
  return <DashboardClient initialSummary={summary} />;
}

function PageLoading() {
  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-7xl animate-pulse space-y-4">
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-28 rounded-xl bg-white" />
          ))}
        </div>
      </div>
    </main>
  );
}
