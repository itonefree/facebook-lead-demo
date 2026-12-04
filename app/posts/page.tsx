import { Suspense } from "react";
import AppNav from "@/components/app-nav";
import { getAIProviderIdentity } from "@/lib/ai/ai.provider";
import { getIndustry } from "@/lib/industry-config";
import { isLeadClassification } from "@/lib/ai/ai.types";
import {
  getAppSettings,
  getGroups,
  getPosts,
} from "@/lib/storage";
import PostsClient from "./posts-client";

export default function PostsPage() {
  return (
    <>
      <AppNav />
      <Suspense fallback={<PostsLoading />}>
        <PostsData />
      </Suspense>
    </>
  );
}

async function PostsData() {
  const [settings, groups, storedPosts] = await Promise.all([
    getAppSettings(),
    getGroups(),
    getPosts(),
  ]);
  const industry = getIndustry(settings.activeIndustryCode);
  const posts = storedPosts.filter(
    (post) =>
      post.industryCode === industry.code ||
      (isLeadClassification(post.aiClassification) &&
        post.aiClassification.industryCode === industry.code),
  );
  const initialAiValidated = Boolean(
    settings.aiValidation?.passed &&
      settings.aiValidation.providerIdentity ===
        getAIProviderIdentity(industry.code) &&
      settings.aiValidation.industryCode === industry.code,
  );

  return (
    <PostsClient
      initialGroups={groups.filter(
        (group) =>
          group.industryCode === industry.code ||
          (!group.industryCode && industry.code === "RENTAL"),
      )}
      initialPosts={posts}
      initialAiValidated={initialAiValidated}
      leadThreshold={industry.leadThreshold}
      extractionFields={industry.extractionFields}
      industryCode={industry.code}
      industryName={industry.name}
    />
  );
}

function PostsLoading() {
  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-6xl animate-pulse space-y-4">
        <div className="h-8 w-56 rounded bg-slate-200" />
        <div className="h-44 rounded-xl bg-white" />
      </div>
    </main>
  );
}
