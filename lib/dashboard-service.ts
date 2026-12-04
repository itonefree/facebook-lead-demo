import type { FacebookPost, SyncRun } from "./storage";
import { getAppSettings, getGroups, getPosts, getSyncRuns } from "./storage";
import { getIndustry } from "./industry-config";
import { getAIProviderIdentity } from "./ai/ai.provider";
import { isLeadClassification } from "./ai/ai.types";

export type DashboardSummary = {
  industryCode: string;
  industryName: string;
  aiProviderIdentity: string;
  aiValidationPassed: boolean;
  aiValidationAt?: string;
  activeGroups: number;
  originalPostCount: number;
  classifiedCount: number;
  potentialLeadCount: number;
  notRelevantCount: number;
  uncertainCount: number;
  goodFeedbackCount: number;
  badFeedbackCount: number;
  dailyActivity: Array<{ date: string; posts: number; leads: number }>;
  recentLeads: FacebookPost[];
  recentSyncRuns: SyncRun[];
};

function isIndustryPost(post: FacebookPost, industryCode: string): boolean {
  return (
    post.industryCode === industryCode ||
    (isLeadClassification(post.aiClassification) &&
      post.aiClassification.industryCode === industryCode)
  );
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [settings, groups, allPosts, syncRuns] = await Promise.all([
    getAppSettings(),
    getGroups(),
    getPosts(),
    getSyncRuns(),
  ]);
  const industry = getIndustry(settings.activeIndustryCode);
  const posts = allPosts.filter((post) => isIndustryPost(post, industry.code));
  const classifications = posts
    .map((post) => post.aiClassification)
    .filter(isLeadClassification);
  const leads = posts.filter(
    (post) =>
      isLeadClassification(post.aiClassification) &&
      post.aiClassification.classification === "POTENTIAL_LEAD" &&
      post.aiClassification.leadScore >= industry.leadThreshold,
  );
  const today = new Date();
  const dailyActivity = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() - (6 - index));
    const date = day.toISOString().slice(0, 10);
    const dayPosts = posts.filter(
      (post) =>
        (post.syncedAt ?? post.createdAt ?? "").slice(0, 10) === date,
    );
    return {
      date,
      posts: dayPosts.length,
      leads: dayPosts.filter((post) => leads.includes(post)).length,
    };
  });

  return {
    industryCode: industry.code,
    industryName: industry.name,
    aiProviderIdentity: getAIProviderIdentity(industry.code),
    aiValidationPassed: Boolean(
      settings.aiValidation?.passed &&
        settings.aiValidation.providerIdentity ===
          getAIProviderIdentity(industry.code) &&
        settings.aiValidation.industryCode === industry.code,
    ),
    aiValidationAt: settings.aiValidation?.passedAt,
    activeGroups: groups.filter(
      (group) =>
        group.status === "ACTIVE" &&
        (group.industryCode
          ? group.industryCode === industry.code
          : industry.code === "RENTAL"),
    ).length,
    originalPostCount: posts.length,
    classifiedCount: classifications.length,
    potentialLeadCount: leads.length,
    notRelevantCount: classifications.filter(
      (classification) => classification.classification === "NOT_RELEVANT",
    ).length,
    uncertainCount: classifications.filter(
      (classification) => classification.classification === "UNCERTAIN",
    ).length,
    goodFeedbackCount: leads.filter(
      (post) => post.feedback?.rating === "GOOD",
    ).length,
    badFeedbackCount: leads.filter((post) => post.feedback?.rating === "BAD")
      .length,
    dailyActivity,
    recentLeads: leads
      .sort((left, right) =>
        (right.syncedAt ?? right.createdAt ?? "").localeCompare(
          left.syncedAt ?? left.createdAt ?? "",
        ),
      )
      .slice(0, 5),
    recentSyncRuns: syncRuns
      .filter((run) => {
        if (run.industryCode) {
          return run.industryCode === industry.code;
        }
        const group = groups.find((item) => item.id === run.groupId);
        return group?.industryCode === industry.code ||
          (!group?.industryCode && industry.code === "RENTAL");
      })
      .slice(0, 8),
  };
}
