import fs from "node:fs/promises";
import path from "node:path";
import type {
  LeadClassification,
  LegacyLeadClassification,
} from "./ai/ai.types";
import { getIndustry } from "./industry-config";

const DATA_DIR = path.join(process.cwd(), "data");

const GROUPS_FILE = path.join(DATA_DIR, "groups.json");
const POSTS_FILE = path.join(DATA_DIR, "posts.json");
const KEYWORDS_FILE = path.join(DATA_DIR, "keywords.json");
const SYNC_RUNS_FILE = path.join(DATA_DIR, "sync-runs.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const fileLocks = new Map<string, Promise<void>>();

// ================================
// TYPES
// ================================

export type FacebookGroup = {
  id: string;
  name: string;
  url: string;
  status: "ACTIVE" | "INACTIVE";
  industryCode?: string;
  createdAt?: string;
};

export type FacebookPost = {
  id: string;
  groupId: string;
  groupName: string;
  content: string;
  postUrl: string;
  createdAt?: string;
  syncedAt?: string;
  matchedKeywords: string[];
  industryCode?: string;
  aiClassification?: LeadClassification | LegacyLeadClassification;
  classificationError?: string;
  feedback?: {
    rating: "GOOD" | "BAD";
    note: string;
    updatedAt: string;
  };
};

export type Keyword = string;
export type SyncRun = {
  id: string;
  groupId: string;
  groupName: string;
  industryCode?: string;
  status: "SUCCESS" | "PARTIAL" | "ERROR";
  startedAt: string;
  finishedAt: string;
  fetchedCount: number;
  classifiedCount: number;
  leadCount: number;
  savedCount: number;
  aiBatchCount?: number;
  aiRequestCount?: number;
  classificationDurationMs?: number;
  error?: string;
};

export type AppSettings = {
  activeIndustryCode: string;
  aiValidation?: {
    providerIdentity: string;
    industryCode: string;
    passedAt: string;
    passed: boolean;
    summary: string;
  };
};

// ================================
// JSON STORAGE
// ================================

async function ensureFile(
  filePath: string,
  defaultValue: unknown,
): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });

  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, JSON.stringify(defaultValue, null, 2), "utf8");
  }
}

async function readJson<T>(filePath: string, defaultValue: T): Promise<T> {
  await ensureFile(filePath, defaultValue);

  try {
    const content = await fs.readFile(filePath, "utf8");
    return JSON.parse(content) as T;
  } catch (error) {
    console.error(`Cannot read JSON file: ${filePath}`, error);
    throw new Error(`Dữ liệu JSON không hợp lệ: ${path.basename(filePath)}`);
  }
}

async function writeJson<T>(filePath: string, data: T): Promise<void> {
  await ensureFile(filePath, []);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

async function withFileLock<T>(
  filePath: string,
  operation: () => Promise<T>,
): Promise<T> {
  const previous = fileLocks.get(filePath) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  fileLocks.set(filePath, current);
  await previous;

  try {
    return await operation();
  } finally {
    release();
    if (fileLocks.get(filePath) === current) {
      fileLocks.delete(filePath);
    }
  }
}

// ================================
// FACEBOOK GROUPS
// ================================

export async function getGroups(): Promise<FacebookGroup[]> {
  const groups = await readJson<FacebookGroup[]>(GROUPS_FILE, []);
  return groups.map((group) => ({
    ...group,
    industryCode: group.industryCode,
  }));
}

export async function addGroup(
  input: Pick<FacebookGroup, "name" | "url"> & {
    industryCode?: string;
  },
): Promise<FacebookGroup> {
  const name = input.name.trim();
  const normalizedUrl = normalizeFacebookGroupUrl(input.url);

  if (!name || !normalizedUrl) {
    throw new Error("Tên nhóm và đường dẫn không được để trống");
  }

  return withFileLock(GROUPS_FILE, async () => {
    const groups = await getGroups();
    const groupId = extractGroupId(normalizedUrl);
    const duplicated = groups.find(
      (group) =>
        group.url.replace(/\/+$/, "").toLowerCase() ===
        normalizedUrl.toLowerCase(),
    );

    if (duplicated) {
      throw new Error("Nhóm Facebook này đã tồn tại");
    }

    const group: FacebookGroup = {
      id: groupId,
      name,
      url: normalizedUrl,
      status: "ACTIVE",
      industryCode: input.industryCode || "RENTAL",
      createdAt: new Date().toISOString(),
    };

    await writeJson(GROUPS_FILE, [...groups, group]);
    return group;
  });
}

export async function deleteGroup(id: string): Promise<void> {
  await withFileLock(GROUPS_FILE, async () => {
    const groups = await getGroups();
    const filtered = groups.filter((group) => group.id !== id);
    if (filtered.length === groups.length) {
      throw new Error("Không tìm thấy nhóm Facebook");
    }
    await writeJson(GROUPS_FILE, filtered);
  });
}

export async function updateGroupStatus(
  id: string,
  status: FacebookGroup["status"],
): Promise<FacebookGroup> {
  return withFileLock(GROUPS_FILE, async () => {
    const groups = await getGroups();
    const group = groups.find((item) => item.id === id);
    if (!group) {
      throw new Error("Không tìm thấy nhóm Facebook");
    }
    group.status = status;
    await writeJson(GROUPS_FILE, groups);
    return group;
  });
}

// ================================
// FACEBOOK POSTS
// ================================

export async function getPosts(): Promise<FacebookPost[]> {
  const posts = await readJson<FacebookPost[]>(POSTS_FILE, []);
  return posts.map(normalizeLegacyPost);
}

export async function addPosts(newPosts: FacebookPost[]): Promise<number> {
  return withFileLock(POSTS_FILE, async () => {
    const posts = await getPosts();
    const storedByKey = new Map(posts.map((post) => [postKey(post), post]));
    const newPostsToStore: FacebookPost[] = [];
    let addedCount = 0;

    for (const post of newPosts) {
      const key = postKey(post);
      const existing = storedByKey.get(key);
      if (!existing) {
        storedByKey.set(key, post);
        newPostsToStore.push(post);
        addedCount += 1;
        continue;
      }

      Object.assign(existing, {
        ...post,
        aiClassification: post.aiClassification ?? existing.aiClassification,
        classificationError: post.aiClassification
          ? post.classificationError
          : post.classificationError ?? existing.classificationError,
        feedback: existing.feedback,
      });
    }

    await writeJson(POSTS_FILE, [...newPostsToStore, ...posts]);
    return addedCount;
  });
}

export async function saveLeadFeedback(
  groupId: string,
  postId: string,
  rating: "GOOD" | "BAD",
  note: string,
): Promise<FacebookPost> {
  return withFileLock(POSTS_FILE, async () => {
    const posts = await getPosts();
    const post = posts.find(
      (item) => item.groupId === groupId && item.id === postId,
    );
    if (!post) {
      throw new Error("Không tìm thấy bài viết");
    }
    if (
      !post.aiClassification ||
      !("classification" in post.aiClassification) ||
      post.aiClassification.classification !== "POTENTIAL_LEAD"
    ) {
      throw new Error("Chỉ có thể đánh giá bài được AI phân loại là Lead");
    }

    post.feedback = {
      rating,
      note: note.trim().slice(0, 1000),
      updatedAt: new Date().toISOString(),
    };
    await writeJson(POSTS_FILE, posts);
    return post;
  });
}

export async function appendSyncRun(run: SyncRun): Promise<void> {
  await withFileLock(SYNC_RUNS_FILE, async () => {
    const runs = await getSyncRuns();
    await writeJson(SYNC_RUNS_FILE, [run, ...runs].slice(0, 100));
  });
}

export async function getSyncRuns(): Promise<SyncRun[]> {
  return readJson<SyncRun[]>(SYNC_RUNS_FILE, []);
}

export async function getAppSettings(): Promise<AppSettings> {
  return readJson<AppSettings>(SETTINGS_FILE, {
    activeIndustryCode: "RENTAL",
  });
}

export async function updateActiveIndustry(
  activeIndustryCode: string,
): Promise<AppSettings> {
  getIndustry(activeIndustryCode);
  return withFileLock(SETTINGS_FILE, async () => {
    const previous = await getAppSettings();
    const settings = {
      ...previous,
      activeIndustryCode,
      ...(previous.activeIndustryCode !== activeIndustryCode
        ? { aiValidation: undefined }
        : {}),
    };
    await writeJson(SETTINGS_FILE, settings);
    return settings;
  });
}

export async function saveAIValidation(
  aiValidation: NonNullable<AppSettings["aiValidation"]>,
): Promise<void> {
  await withFileLock(SETTINGS_FILE, async () => {
    const settings = await getAppSettings();
    await writeJson(SETTINGS_FILE, { ...settings, aiValidation });
  });
}

export async function hasValidAIValidation(
  providerIdentity: string,
  industryCode: string,
): Promise<boolean> {
  const { aiValidation } = await getAppSettings();
  return Boolean(
    aiValidation?.passed &&
      aiValidation.providerIdentity === providerIdentity &&
      aiValidation.industryCode === industryCode,
  );
}

// ================================
// KEYWORDS
// ================================

export async function getKeywords(): Promise<Keyword[]> {
  return readJson<Keyword[]>(KEYWORDS_FILE, []);
}

export async function saveKeywords(keywords: Keyword[]): Promise<void> {
  const normalized = [
    ...new Set(keywords.map((keyword) => keyword.trim()).filter(Boolean)),
  ];

  await writeJson(KEYWORDS_FILE, normalized);
}

// ================================
// HELPERS
// ================================

function extractGroupId(url: string): string {
  const parsedUrl = new URL(url);
  const match = parsedUrl.pathname.match(/^\/groups\/([^/]+)/i);

  if (!match) {
    throw new Error("Đường dẫn nhóm Facebook không hợp lệ");
  }

  return match[1];
}

function normalizeFacebookGroupUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Đường dẫn nhóm Facebook không hợp lệ");
  }

  const host = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:" ||
    (host !== "facebook.com" && host !== "www.facebook.com") ||
    !/^\/groups\/[^/]+\/?$/i.test(url.pathname)
  ) {
    throw new Error("Vui lòng nhập đường dẫn nhóm Facebook hợp lệ");
  }

  return `https://www.facebook.com${url.pathname.replace(/\/+$/, "")}`;
}

function postKey(post: Pick<FacebookPost, "groupId" | "id">): string {
  return `${post.groupId}:${post.id}`;
}

function normalizeLegacyPost(post: FacebookPost): FacebookPost {
  if (
    post.industryCode &&
    post.aiClassification &&
    "isLead" in post.aiClassification &&
    typeof post.aiClassification.isLead === "boolean"
  ) {
    const legacy = post.aiClassification;
    const legacyExtraction = legacy as unknown as {
      extracted?: Record<string, unknown>;
    };
    const source =
      legacyExtraction.extracted && typeof legacyExtraction.extracted === "object"
        ? legacyExtraction.extracted
        : {};
    const text = (key: string) =>
      typeof source[key] === "string" && source[key]
        ? (source[key] as string)
        : null;
    const extracted: LeadClassification["extracted"] = {
      need: text("rentalNeed") ?? text("need"),
      area: text("area"),
      budget: text("budget"),
      moveInTime: text("moveInTime"),
      occupants: text("occupants"),
      gender: text("gender"),
      requirements: Array.isArray(source.requirements)
        ? source.requirements.filter(
            (item): item is string => typeof item === "string",
          )
        : [],
      contact: text("contact"),
    };

    return {
      ...post,
      industryCode: post.industryCode,
      aiClassification: {
        industryCode: post.industryCode,
        classification: legacy.isLead
          ? "POTENTIAL_LEAD"
          : "NOT_RELEVANT",
        leadScore: Math.min(
          100,
          Math.max(0, Math.round((legacy.confidence || 0) * 100)),
        ),
        reason: legacy.reason,
        extracted,
      },
    };
  }

  if (
    post.aiClassification &&
    "extracted" in post.aiClassification &&
    post.aiClassification.extracted &&
    post.aiClassification.industryCode === "RENTAL" &&
    "rentalNeed" in post.aiClassification.extracted &&
    !("need" in post.aiClassification.extracted)
  ) {
    const legacyExtraction = post.aiClassification.extracted as unknown as Record<
      string,
      unknown
    >;
    return {
      ...post,
      aiClassification: {
        ...post.aiClassification,
        extracted: {
          need:
            typeof legacyExtraction.rentalNeed === "string"
              ? legacyExtraction.rentalNeed
              : null,
          area:
            typeof legacyExtraction.area === "string"
              ? legacyExtraction.area
              : null,
          budget:
            typeof legacyExtraction.budget === "string"
              ? legacyExtraction.budget
              : null,
          moveInTime:
            typeof legacyExtraction.moveInTime === "string"
              ? legacyExtraction.moveInTime
              : null,
          occupants:
            typeof legacyExtraction.occupants === "string"
              ? legacyExtraction.occupants
              : null,
          gender:
            typeof legacyExtraction.gender === "string"
              ? legacyExtraction.gender
              : null,
          requirements: Array.isArray(legacyExtraction.requirements)
            ? legacyExtraction.requirements.filter(
                (item): item is string => typeof item === "string",
              )
            : [],
          contact:
            typeof legacyExtraction.contact === "string"
              ? legacyExtraction.contact
              : null,
        },
      },
    };
  }

  return post;
}
