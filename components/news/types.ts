import type { Post, Tag } from "@/app/generated/prisma/client";

/** A news post on its way to the browser: dates can't travel as such. */
export type ClientPost = Omit<Post, "publishedAt"> & {
  publishedAt: string;
  tags: Tag[];
  /** Of the stored post, see lib/revision.ts. Empty for visitors. */
  revision: string;
};
