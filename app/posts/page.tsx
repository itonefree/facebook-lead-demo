export const instant = false;
import { getGroups, getPosts } from "@/lib/storage";
import PostsClient from "./posts-client";

export default async function PostsPage() {
  const [groups, posts] = await Promise.all([getGroups(), getPosts()]);

  return <PostsClient initialGroups={groups} initialPosts={posts} />;
}
