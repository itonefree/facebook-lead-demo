const SOCIALAPIS_URL = "https://api.socialapis.io/facebook/groups/posts";

export type SocialApiPost = {
  id: string;
  postUrl: string;
  content: string;
  author?: string;
  createdAt?: string;
};

export type SocialApiResult = {
  posts: SocialApiPost[];
  raw: unknown;
};

type SocialApiResponse = {
  data?: {
    posts?: Array<{
      details?: {
        post_id?: string;
        post_link?: string;
        created_time?: string;
        createdAt?: string;
      };
      values?: {
        text?: string;
        created_time?: string;
        createdAt?: string;
      };
    }>;
  };
  posts?: Array<{
    id?: string;
    post_id?: string;
    postId?: string;
    post_link?: string;
    postUrl?: string;
    text?: string;
    content?: string;
    created_time?: string;
    createdAt?: string;
  }>;
  message?: string;
  meta?: {
    statusCode?: number;
  };
};

export async function fetchFacebookGroupPosts(
  groupUrl: string,
  limit = 3,
): Promise<SocialApiResult> {
  const apiKey = process.env.SOCIALAPIS_API_KEY;

  if (!apiKey) {
    throw new Error("Chưa cấu hình SOCIALAPIS_API_KEY");
  }

  const url = new URL(SOCIALAPIS_URL);

  url.searchParams.set("link", groupUrl);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("timezone", "UTC");

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      "x-api-token": apiKey,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  let raw: unknown;
  try {
    raw = await response.json();
  } catch {
    throw new Error(
      `SocialAPIs HTTP ${response.status}: phản hồi không phải JSON hợp lệ`,
    );
  }

  if (!response.ok) {
    throw new Error(
      `SocialAPIs HTTP ${response.status}: ${JSON.stringify(raw)}`,
    );
  }

  if (typeof raw !== "object" || raw === null) {
    throw new Error("SocialAPIs trả về dữ liệu không đúng định dạng");
  }

  const result = raw as SocialApiResponse;
  const nestedPosts = result.data?.posts;
  const topPosts = result.posts;

  if (nestedPosts !== undefined && !Array.isArray(nestedPosts)) {
    throw new Error("SocialAPIs: trường data.posts không phải danh sách bài viết");
  }
  if (topPosts !== undefined && !Array.isArray(topPosts)) {
    throw new Error("SocialAPIs: trường posts không phải danh sách bài viết");
  }

  const posts: SocialApiPost[] = [];

  if (Array.isArray(nestedPosts)) {
    if (nestedPosts.length > 0) {
      const hasUsablePostShape = nestedPosts.some(
        (post) => typeof post.details?.post_id === "string" &&
          post.details.post_id.trim().length > 0,
      );
      if (!hasUsablePostShape) {
        throw new Error(
          "SocialAPIs HTTP 200 nhưng data.posts không chứa bài viết hợp lệ",
        );
      }
    }
    for (const post of nestedPosts) {
      const id = post.details?.post_id?.trim();
      if (!id) {
        continue;
      }
      const createdAt =
        post.details?.created_time ||
        post.details?.createdAt ||
        post.values?.created_time ||
        post.values?.createdAt ||
        undefined;
      posts.push({
        id,
        postUrl: post.details?.post_link?.trim() || "",
        content: post.values?.text ?? "",
        ...(createdAt ? { createdAt } : {}),
      });
    }
  } else if (Array.isArray(topPosts)) {
    if (
      topPosts.length > 0 &&
      !topPosts.some((post) =>
        Boolean(post.id || post.post_id || post.postId),
      )
    ) {
      throw new Error(
        "SocialAPIs HTTP 200 nhưng posts không chứa bài viết hợp lệ",
      );
    }
    for (const post of topPosts) {
      const id = (post.id || post.post_id || post.postId)?.trim();
      if (!id) {
        continue;
      }
      const createdAt = post.created_time || post.createdAt || undefined;
      posts.push({
        id,
        postUrl: (post.post_link || post.postUrl || "").trim(),
        content: post.text || post.content || "",
        ...(createdAt ? { createdAt } : {}),
      });
    }
  } else {
    throw new Error(
      "SocialAPIs HTTP 200 nhưng không tìm thấy danh sách bài viết hợp lệ",
    );
  }

  return {
    posts,
    raw,
  };
}
