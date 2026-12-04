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
      };
      values?: {
        text?: string;
      };
    }>;
  };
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

  const raw: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      `SocialAPIs HTTP ${response.status}: ${JSON.stringify(raw)}`,
    );
  }

  const result = raw as SocialApiResponse;

  const sourcePosts = result.data?.posts ?? [];

  const posts: SocialApiPost[] = sourcePosts
    .filter((post) => post.details?.post_id)
    .map((post) => ({
      id: post.details!.post_id!,
      postUrl: post.details?.post_link ?? "",
      content: post.values?.text ?? "",
    }));

  return {
    posts,
    raw,
  };
}
