import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PostsAdmin } from "@/components/admin/posts-admin";
import { postSnapshot } from "@/lib/audit-log";
import { getAllPosts } from "@/lib/content";
import { formatDay, isOnLaterDay } from "@/lib/format-date";
import { prisma } from "@/lib/prisma";
import { revisionOf } from "@/lib/revision";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "News posts — Admin" };

/** The whole post, for the window to change it. The list does without the texts, which can be long. */
async function getPostToEdit(id: string) {
  const post = await prisma.post.findUnique({ where: { id }, include: { tags: true } });
  return post && { ...post, publishedAt: post.publishedAt.toISOString(), revision: revisionOf(postSnapshot(post)) };
}

export default async function AdminPostsPage({ searchParams }: { searchParams: Promise<{ edit?: string | string[] }> }) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const { edit } = await searchParams;
  const [posts, lists, opened] = await Promise.all([
    getAllPosts(),
    prisma.block.findMany({ where: { type: "postList" }, select: { id: true, page: { select: { slug: true, title: true } } }, orderBy: [{ page: { title: "asc" } }, { order: "asc" }] }),
    typeof edit === "string" ? getPostToEdit(edit) : null,
  ]);
  const now = new Date();

  return (
    <PostsAdmin
      posts={posts.map(({ id, slug, title, publishedAt, tags, block: { page } }) => ({
        id,
        slug,
        title,
        day: isOnLaterDay(publishedAt, now) ? `Appears on ${formatDay(publishedAt)}` : formatDay(publishedAt),
        tags: tags.map((tag) => ({ id: tag.id, name: tag.name, color: tag.color })),
        page,
      }))}
      // The news page comes first: that is where a post belongs unless somebody chooses another one.
      lists={lists.map(({ id, page }) => ({ blockId: id, page: page.title, isNews: page.slug === "news" })).sort((a, b) => Number(b.isNews) - Number(a.isNews))}
      opened={opened}
    />
  );
}
