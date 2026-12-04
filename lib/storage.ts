import fs from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");

const GROUPS_FILE = path.join(DATA_DIR, "groups.json");
const POSTS_FILE = path.join(DATA_DIR, "posts.json");
const KEYWORDS_FILE = path.join(DATA_DIR, "keywords.json");

// ================================
// TYPES
// ================================

export type FacebookGroup = {
  id: string;
  name: string;
  url: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
};

export type FacebookPost = {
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

export type Keyword = string;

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

// ================================
// FACEBOOK GROUPS
// ================================

export async function getGroups(): Promise<FacebookGroup[]> {
  return readJson<FacebookGroup[]>(GROUPS_FILE, []);
}

export async function addGroup(
  input: Pick<FacebookGroup, "name" | "url">,
): Promise<FacebookGroup> {
  const groups = await getGroups();

  const name = input.name.trim();
  const normalizedUrl = input.url.trim().replace(/\/+$/, "");

  if (!name || !normalizedUrl) {
    throw new Error("Tên nhóm và đường dẫn không được để trống");
  }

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
    createdAt: new Date().toISOString(),
  };

  groups.push(group);

  await writeJson(GROUPS_FILE, groups);

  return group;
}

export async function deleteGroup(id: string): Promise<void> {
  const groups = await getGroups();

  const filtered = groups.filter((group) => group.id !== id);

  if (filtered.length === groups.length) {
    throw new Error("Không tìm thấy nhóm Facebook");
  }

  await writeJson(GROUPS_FILE, filtered);
}

export async function updateGroupStatus(
  id: string,
  status: FacebookGroup["status"],
): Promise<FacebookGroup> {
  const groups = await getGroups();

  const group = groups.find((item) => item.id === id);

  if (!group) {
    throw new Error("Không tìm thấy nhóm Facebook");
  }

  group.status = status;

  await writeJson(GROUPS_FILE, groups);

  return group;
}

// ================================
// FACEBOOK POSTS
// ================================

export async function getPosts(): Promise<FacebookPost[]> {
  return readJson<FacebookPost[]>(POSTS_FILE, []);
}

export async function addPosts(newPosts: FacebookPost[]): Promise<number> {
  const posts = await getPosts();

  const existingIds = new Set(posts.map((post) => post.id));
  const addedIds = new Set<string>();

  const uniquePosts = newPosts.filter((post) => {
    if (existingIds.has(post.id) || addedIds.has(post.id)) {
      return false;
    }

    addedIds.add(post.id);
    return true;
  });

  await writeJson(POSTS_FILE, [...uniquePosts, ...posts]);

  return uniquePosts.length;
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
  const match = url.match(/facebook\.com\/groups\/([^/?#]+)/i);

  if (!match) {
    throw new Error("Đường dẫn nhóm Facebook không hợp lệ");
  }

  return match[1];
}
