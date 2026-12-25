import { createHash } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";
import { extractWikiHeadings } from "@/lib/wiki-headings";
import type { TxClient } from "@/lib/audit-log";
import { inOrder } from "@/lib/ordering";
import { pagePath } from "@/lib/routes";
import { siteUrl } from "@/lib/site-url";
import { parseBlockData } from "@/lib/validation/blocks";
import { isWikiEditableBlockType, isWikiSlug, WIKI_ROOT_SLUG, type WikiEditableBlockType } from "@/lib/validation/wiki";
import { firstOf, linkTargetsIn, textWarnings, type LinkTargets } from "@/lib/wiki-entrance/warnings";

/**
 * How the wiki entrance (app/api/wiki/**) reads pages and presents them to
 * the language model on the other side.
 */

const wikiPageInclude = {
  blocks: {
    orderBy: inOrder,
    include: {
      features: { orderBy: inOrder },
      ruleSections: { orderBy: inOrder, include: { rules: { orderBy: inOrder } } },
      posts: {
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        include: { tags: { select: { id: true }, orderBy: { id: "asc" } } },
      },
    },
  },
} satisfies Prisma.PageInclude;

export type WikiPageRow = Prisma.PageGetPayload<{ include: typeof wikiPageInclude }>;
export type WikiBlockRow = WikiPageRow["blocks"][number];
type ReadClient = Pick<TxClient, "page">;

/** Part of every query for wiki pages, so that nothing else is ever loaded.
 * The database compares prefixes without regard to case; `isWikiSlug`, which
 * every result has to pass as well, states the rule exactly. */
const inWiki = {
  OR: [{ slug: WIKI_ROOT_SLUG }, { slug: { startsWith: `${WIKI_ROOT_SLUG}/` } }],
} satisfies Prisma.PageWhereInput;

/** Page by page in small groups, because a query can carry 999 values at most
 * and this one carries the id of every block it has found. */
const PAGES_PER_QUERY = 10;

export async function loadWikiPages(client: ReadClient): Promise<WikiPageRow[]> {
  const all = await client.page.findMany({ where: inWiki, select: { id: true }, orderBy: { slug: "asc" } });
  const pages: WikiPageRow[] = [];
  for (let start = 0; start < all.length; start += PAGES_PER_QUERY) {
    const ids = all.slice(start, start + PAGES_PER_QUERY).map(({ id }) => id);
    pages.push(...(await client.page.findMany({ where: { id: { in: ids } }, include: wikiPageInclude, orderBy: { slug: "asc" } })));
  }
  return pages.filter((page) => isWikiSlug(page.slug));
}

/** Null for a page outside the wiki as well as for one that does not exist:
 * a key must not be able to tell the two apart. */
export async function loadWikiPage(client: ReadClient, id: string): Promise<WikiPageRow | null> {
  const page = await client.page.findFirst({ where: { id, ...inWiki }, include: wikiPageInclude });
  return page && isWikiSlug(page.slug) ? page : null;
}

export async function countWikiPages(client: ReadClient, where: Prisma.PageWhereInput = {}): Promise<number> {
  return client.page.count({ where: { AND: [inWiki, where] } });
}

/**
 * Fingerprint of everything a person can change on the page, including the
 * cards, rules and posts its blocks own. It is computed from the content
 * because no timestamp will do: `Page.updatedAt` does not move when a block or
 * a card is edited. `published` counts too, so that a change written for a
 * hidden page is refused, not put live, when somebody has published it since.
 */
export function wikiPageRevision(page: WikiPageRow): string {
  const content = [
    [page.slug, page.title, page.metaDescription, page.headerContent, page.redirectUrl],
    [page.published, page.protected, page.theme, page.customThemeId],
    page.blocks.map((block) => [
      [block.id, block.type, block.data, block.blockDefinitionId],
      block.features.map((f) => [f.id, f.eyebrow, f.title, f.description, f.icon, f.accent, f.href]),
      block.ruleSections.map((s) => [
        [s.id, s.title, s.description],
        s.rules.map((r) => [r.id, r.title, r.description]),
      ]),
      block.posts.map((p) => [
        [p.id, p.slug, p.title, p.excerpt, p.body, p.publishedAt.toISOString(), p.author],
        p.tags.map((tag) => tag.id),
      ]),
    ]),
  ];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Null when the stored text is not a JSON object, which only a damaged row can cause. */
export function storedBlockData(block: Pick<WikiBlockRow, "data">): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(block.data);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** A block the entrance can change: of a type it knows, with data that fits the
 * type. Anything else would be shown to the model as something it isn't. */
export type EditableBlock = { row: WikiBlockRow; type: WikiEditableBlockType; data: Record<string, unknown> };

export function editableBlock(row: WikiBlockRow): EditableBlock | null {
  if (!isWikiEditableBlockType(row.type)) return null;
  const parsed = parseBlockData(row.type, storedBlockData(row));
  return parsed.success ? { row, type: row.type, data: parsed.data as Record<string, unknown> } : null;
}

/** Every piece of text inside a value, however deeply nested. */
export function textsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(textsIn);
  if (isRecord(value)) return Object.values(value).flatMap(textsIn);
  return [];
}

/** All texts of a block together with those of the cards and rules in it. */
export function textsOfBlock(block: WikiBlockRow): string[] {
  return [
    ...textsIn(storedBlockData(block)),
    ...block.features.flatMap((card) => [card.eyebrow, card.title, card.description, card.href ?? ""]),
    ...block.ruleSections.flatMap((section) => [
      section.title,
      section.description,
      ...section.rules.flatMap((rule) => [rule.title, rule.description]),
    ]),
  ].filter((text) => text !== "");
}

/** What the page talks about, in page order, so that a reader can tell from
 * the list which pages concern a topic. */
function outline(page: WikiPageRow): string[] {
  return page.blocks.flatMap((block) => {
    const data = storedBlockData(block) ?? {};
    const own = [data.heading, data.title].filter((text): text is string => typeof text === "string" && text !== "");
    const sections = typeof data.markdown === "string" ? extractWikiHeadings(data.markdown).map((h) => h.text) : [];
    const questions = Array.isArray(data.items) ? data.items.map((item) => isRecord(item) && (item.question ?? item.label)) : [];
    return [
      ...own,
      ...sections,
      ...questions.filter((text): text is string => typeof text === "string"),
      ...block.features.map((card) => card.title),
      ...block.ruleSections.map((section) => section.title),
    ];
  });
}

/** The word above the page's heading, by which the wiki's index groups pages. */
function category(page: WikiPageRow): string | null {
  const header = page.blocks.find((block) => block.type === "pageHeader");
  const eyebrow = header && storedBlockData(header)?.eyebrow;
  return typeof eyebrow === "string" && eyebrow ? eyebrow : null;
}

/** The other wiki pages this one links to. */
function linksTo(page: WikiPageRow): string[] {
  const targets = page.blocks.flatMap(textsOfBlock).flatMap((text) => linkTargetsIn(text, page.slug));
  return [...new Set(targets.map(({ slug }) => slug))].filter((slug) => slug !== page.slug && isWikiSlug(slug));
}

function pageHead(page: WikiPageRow) {
  return {
    id: page.id,
    slug: page.slug,
    url: `${siteUrl()}${pagePath(page.slug)}`,
    title: page.title,
    metaDescription: page.metaDescription,
    published: page.published,
    // Said only where it is unusual: these two change what a reader sees or what can be done.
    ...(page.protected ? { canBeHidden: false } : {}),
    ...(page.redirectUrl ? { redirectsTo: page.redirectUrl } : {}),
  };
}

/**
 * One line of the page list: enough to decide which pages to read in full.
 * `fingerprint` tells whether a page has changed since last time. It is too
 * short to be a `revision`, because that is the proof of having read the page.
 */
export function summarizeWikiPage(page: WikiPageRow) {
  return {
    ...pageHead(page),
    category: category(page),
    outline: outline(page),
    linksTo: linksTo(page),
    characters: page.blocks.flatMap(textsOfBlock).reduce((sum, text) => sum + text.length, 0),
    fingerprint: wikiPageRevision(page).slice(0, 12),
  };
}

const MAX_FOREIGN_TEXT = 2_000;

function serializeBlock(row: WikiBlockRow) {
  const block = editableBlock(row);
  if (!block) {
    // All words in it, so that outdated ones are noticed, but not which fields they come from.
    const text = textsOfBlock(row).join("\n");
    return {
      id: row.id,
      type: row.type,
      editable: false,
      why: isWikiEditableBlockType(row.type)
        ? "The data stored for this block is damaged. Tell the owner."
        : "Only a person can change this kind of block, in the browser. If its text is out of date, tell the owner.",
      text: text.length > MAX_FOREIGN_TEXT ? `${text.slice(0, MAX_FOREIGN_TEXT)} [shortened]` : text,
    };
  }
  return {
    id: row.id,
    type: block.type,
    editable: true,
    data: block.data,
    ...(block.type === "featureGrid"
      ? {
          cards: row.features.map(({ id, eyebrow, title, description, icon, href }) => ({ id, eyebrow, title, description, icon, href })),
        }
      : {}),
  };
}

/** A page with everything on it. No e-mail addresses and nothing about pages outside the wiki. */
export function serializeWikiPage(page: WikiPageRow, targets: LinkTargets) {
  const context = { slug: page.slug, targets };
  const problems = page.blocks.flatMap((row) => [
    ...textWarnings(`${row.type} ${row.id}`, editableBlock(row)?.data, context),
    ...row.features.flatMap(({ id, eyebrow, title, description, href }) =>
      textWarnings(`card ${id}`, { eyebrow, title, description, href }, context),
    ),
  ]);
  return {
    ...pageHead(page),
    revision: wikiPageRevision(page),
    linksTo: linksTo(page),
    // What readers stumble over right now, as far as the site itself can tell.
    problems: firstOf(problems),
    blocks: page.blocks.map(serializeBlock),
  };
}
