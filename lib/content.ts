import "server-only";
import { cache } from "react";
import type { Prisma } from "@/app/generated/prisma/client";
import { builtInBlockData } from "@/lib/block-data";
import { CONTENT_KEYS, type SiteContent } from "@/lib/content-keys";
import { inOrder } from "@/lib/ordering";
import { prisma } from "@/lib/prisma";
import { pagePath } from "@/lib/routes";
import { viewerIsAdmin } from "@/lib/session";
import { siteConfig } from "@/lib/site-config";
import type { Tone } from "@/lib/themes";
import type { WikiPageReference } from "@/lib/wiki-links";

/**
 * Data layer for editable content. Reads go straight through Prisma with
 * fallback defaults so a missing row (e.g. a fresh DB before seeding) never
 * crashes a page — it just renders placeholder text instead.
 */

export async function getSiteContent(): Promise<SiteContent> {
  const blocks = await prisma.contentBlock.findMany({
    where: { key: { in: Object.values(CONTENT_KEYS) } },
  });
  const values = new Map(blocks.map((block) => [block.key, block.value]));

  return {
    heroName: values.get(CONTENT_KEYS.heroName) ?? siteConfig.name,
    heroTagline: values.get(CONTENT_KEYS.heroTagline) ?? siteConfig.tagline,
    serverIp: values.get(CONTENT_KEYS.serverIp) ?? siteConfig.ip,
  };
}

// What the blocks of a page show from other tables. Each takes the ids of all
// blocks that need it and asks nothing when there are none.
export async function getRuleSectionsByBlockIds(blockIds: string[]) {
  if (blockIds.length === 0) return [];
  return prisma.ruleSection.findMany({
    where: { blockId: { in: blockIds } },
    orderBy: inOrder,
    include: { rules: { orderBy: inOrder } },
  });
}

export async function getFeaturesByBlockIds(blockIds: string[]) {
  if (blockIds.length === 0) return [];
  return prisma.feature.findMany({ where: { blockId: { in: blockIds } }, orderBy: inOrder });
}

/** The cards on the wiki's front page, in the order in which they are numbered there. */
export async function getWikiEntries() {
  return prisma.feature.findMany({
    where: { block: { type: "featureGrid", page: { slug: "wiki", published: true } } },
    orderBy: [...inOrder.map((rule) => ({ block: rule })), ...inOrder],
  });
}

/** The color each of these pages has at its top, by slug. A page without such an area, or a hidden one, has none. */
export async function getCoverTones(slugs: string[]): Promise<Record<string, Tone>> {
  if (slugs.length === 0) return {};
  const covers = await prisma.block.findMany({
    where: { type: { in: ["hero", "pageHeader"] }, page: { slug: { in: slugs }, published: true } },
    orderBy: inOrder,
    select: { type: true, data: true, page: { select: { slug: true } } },
  });
  const tones: Record<string, Tone> = {};
  for (const { type, data, page } of covers) {
    tones[page.slug] ??= type === "hero" ? "accent" : (builtInBlockData("pageHeader", data).tone ?? "neutral");
  }
  return tones;
}

/** A post with a date in the future waits for that date, and one that belongs
 * to a hidden page is as hidden as its page. Admins see both. */
async function visiblePosts(): Promise<Prisma.PostWhereInput> {
  return (await viewerIsAdmin()) ? {} : { publishedAt: { lte: new Date() }, block: { page: { published: true } } };
}

export async function getPostsByBlockIds(blockIds: string[]) {
  if (blockIds.length === 0) return [];
  return prisma.post.findMany({
    where: { blockId: { in: blockIds }, ...(await visiblePosts()) },
    orderBy: { publishedAt: "desc" },
    include: { tags: true },
  });
}

/** Posts of the whole site that have at least one of the tags, or with `null` all of them. */
export async function getPostsByTagIds(tagIds: string[] | null) {
  if (tagIds?.length === 0) return [];
  return prisma.post.findMany({
    where: { ...(tagIds && { tags: { some: { id: { in: tagIds } } } }), ...(await visiblePosts()) },
    orderBy: { publishedAt: "desc" },
    include: { tags: true },
  });
}

/** The block types made by admins, with their fields. */
export async function getBlockDefinitions(ids: string[]) {
  if (ids.length === 0) return [];
  return prisma.blockDefinition.findMany({ where: { id: { in: ids } }, include: { fields: { orderBy: { order: "asc" } } } });
}

export const getVisiblePost = cache(async (slug: string) =>
  prisma.post.findFirst({ where: { slug, ...(await visiblePosts()) }, include: { tags: true, block: { select: { page: true } } } }),
);

/** The posts before and after one in its own list, in the order that list has. */
export async function getPostNeighbors({ slug, blockId }: { slug: string; blockId: string }) {
  const posts = await prisma.post.findMany({ where: { blockId, ...(await visiblePosts()) }, orderBy: { publishedAt: "desc" }, select: { slug: true, title: true } });
  const place = posts.findIndex((post) => post.slug === slug);
  return { before: posts[place + 1], after: posts[place - 1] };
}

// ---------------------------------------------------------------------------
// Pages, Blocks, Nav
// ---------------------------------------------------------------------------

export const getPageBySlug = cache(async (slug: string) =>
  prisma.page.findUnique({
    where: { slug },
    include: { blocks: { orderBy: inOrder } },
  }),
);

/** The published pages above a nested one, outermost first: "wiki/mining/tunneller" stands below "wiki" and "wiki/mining". */
export async function getPagesAbove(slug: string): Promise<WikiPageReference[]> {
  const segments = slug.split("/");
  const above = segments.slice(1).map((_, index) => segments.slice(0, index + 1).join("/"));
  if (above.length === 0) return [];
  const pages = await prisma.page.findMany({ where: { slug: { in: above }, published: true, redirectUrl: null }, select: { slug: true, title: true } });
  return pages.sort((a, b) => a.slug.length - b.slug.length);
}

/** The page as the person asking may see it: one that isn't published exists for admins only. */
export async function getVisiblePage(slug: string) {
  const page = await getPageBySlug(slug);
  return page && (page.published || (await viewerIsAdmin())) ? page : null;
}

/** At these addresses stands a part of the program. Their rows hold a title for the browser tab and nothing else that has an effect. */
export const PROGRAM_PAGES = ["login", "account", "admin", "panel"];

/** Every page, also the hidden ones, with the number of menu entries that belong to it. */
export async function getPages() {
  return prisma.page.findMany({ orderBy: { title: "asc" }, include: { _count: { select: { navItems: true } } } });
}

/** The published pages below each address, for the lists of pages. An address that only forwards to another isn't one of them. */
export async function getPagesBySlugPrefixes(prefixes: readonly string[]): Promise<Record<string, WikiPageReference[]>> {
  const uniquePrefixes = [...new Set(prefixes)].filter(Boolean);
  const grouped = Object.fromEntries(uniquePrefixes.map((prefix) => [prefix, [] as WikiPageReference[]]));
  if (uniquePrefixes.length === 0) return grouped;

  const rows = await prisma.page.findMany({
    where: {
      published: true,
      redirectUrl: null,
      OR: uniquePrefixes.map((prefix) => ({ slug: { startsWith: `${prefix}/` } })),
    },
    select: { slug: true, title: true },
    orderBy: { slug: "asc" },
  });

  for (const row of rows) {
    for (const prefix of uniquePrefixes) {
      if (row.slug.startsWith(`${prefix}/`)) grouped[prefix].push(row);
    }
  }
  return grouped;
}

/** Every page a `[[link]]` can lead to. An address that forwards counts: the link still arrives. */
export async function getPublishedPageReferences(): Promise<WikiPageReference[]> {
  return prisma.page.findMany({
    where: { published: true },
    select: { slug: true, title: true },
    orderBy: { slug: "asc" },
  });
}

/** Everything a search engine should know about. */
export async function getPublicAddresses() {
  const [pages, posts] = await Promise.all([
    prisma.page.findMany({
      where: { published: true, redirectUrl: null, slug: { notIn: PROGRAM_PAGES } },
      select: { slug: true, updatedAt: true },
      orderBy: { slug: "asc" },
    }),
    prisma.post.findMany({
      where: { publishedAt: { lte: new Date() }, block: { page: { published: true } } },
      select: { slug: true, publishedAt: true },
      orderBy: { publishedAt: "desc" },
    }),
  ]);
  return [
    ...pages.map((page) => ({ path: pagePath(page.slug), lastModified: page.updatedAt })),
    ...posts.map((post) => ({ path: `/news/${post.slug}`, lastModified: post.publishedAt })),
  ];
}

/** Every menu entry, for the people who arrange them. */
export async function getNavTree() {
  return prisma.navItem.findMany({
    where: { parentId: null },
    orderBy: inOrder,
    include: {
      page: { select: { slug: true, published: true } },
      children: { orderBy: inOrder, include: { page: { select: { slug: true, published: true } } } },
    },
  });
}

/** The menu a visitor gets. An entry whose page is hidden would lead nowhere,
 * so it goes, unless it holds others: then it stays as their heading. */
export async function getMenu() {
  const reachable: Prisma.NavItemWhereInput = { OR: [{ pageId: null }, { page: { published: true } }] };
  const entries = await prisma.navItem.findMany({
    where: { parentId: null },
    orderBy: inOrder,
    include: {
      page: { select: { slug: true, published: true } },
      children: { where: reachable, orderBy: inOrder, include: { page: { select: { slug: true } } } },
    },
  });
  return entries
    .map(({ page, ...entry }) => ({ ...entry, page: page?.published ? { slug: page.slug } : null }))
    .filter((entry) => entry.href || entry.page || entry.children.length > 0);
}

/** Every post of the site with the page it stands on, also those that visitors don't see yet. */
export async function getAllPosts() {
  return prisma.post.findMany({
    orderBy: [{ publishedAt: "desc" }, { title: "asc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      publishedAt: true,
      tags: { orderBy: { name: "asc" } },
      block: { select: { page: { select: { slug: true, title: true, published: true } } } },
    },
  });
}
