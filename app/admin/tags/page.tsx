import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TagsAdmin } from "@/components/admin/tags-admin";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Tags — Admin" };

export default async function AdminTagsPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const tags = await prisma.tag.findMany({ include: { _count: { select: { posts: true } } } });
  return <TagsAdmin tags={tags.map(({ id, name, color, _count }) => ({ id, name, color, postCount: _count.posts })).sort((a, b) => a.name.localeCompare(b.name))} />;
}
