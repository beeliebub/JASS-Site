import type { TxClient } from "@/lib/audit-log";
import { isPageSlug, isReservedForRoutes } from "@/lib/page-slug";
import { pagePath } from "@/lib/routes";
import { siteUrl } from "@/lib/site-url";
import { RESERVED_SLUGS } from "@/lib/validation/pages";
import { isWikiSlug, WIKI_ROOT_SLUG } from "@/lib/validation/wiki";
import { extractWikiHeadings, isHeadingId } from "@/lib/wiki-headings";
import { findWikiLinks, withoutCode, type WikiTarget } from "@/lib/wiki-links";

/**
 * Things that are allowed but that a reader would stumble over, reported back
 * to the model that wrote them. Every check here describes how the site really
 * renders the text; matters of taste belong in the guide (guide.ts).
 */

export type WikiWarning = { field: string; message: string };

const MAX_LISTED = 50;

/** The first remarks of a long list. Nobody works through thousands of them, and they would push the rest of the answer out of sight. */
export function firstOf<T extends WikiWarning>(remarks: readonly T[]): T[] {
  const left = remarks.length - MAX_LISTED;
  if (left <= 0) return [...remarks];
  return [...remarks.slice(0, MAX_LISTED), { ...remarks[MAX_LISTED], field: "(root)", message: `There are ${left} more that are not listed here.` }];
}

// ---------------------------------------------------------------------------
// Where links can lead
// ---------------------------------------------------------------------------

type LinkedPage = { published: boolean; sections: ReadonlySet<string> };

/** Every page of the site by its address, with the headings of those that belong to the wiki. */
export type LinkTargets = ReadonlyMap<string, LinkedPage>;

/** Where a text stands and what its links can lead to. */
export type LinkContext = { slug: string; targets: LinkTargets };

/** Blocks whose text has headings that a link can lead to. */
const TYPES_WITH_SECTIONS = ["wikiArticle", "richText"];

export function sectionsOf(blocks: readonly { type: string; data: Record<string, unknown> | null }[]): Set<string> {
  return new Set(
    blocks.flatMap(({ type, data }) =>
      TYPES_WITH_SECTIONS.includes(type) && typeof data?.markdown === "string" ? extractWikiHeadings(data.markdown).map(({ id }) => id) : [],
    ),
  );
}

function parsed(data: string): Record<string, unknown> | null {
  try {
    return JSON.parse(data) as Record<string, unknown> | null;
  } catch {
    return null;
  }
}

export async function loadLinkTargets(tx: Pick<TxClient, "page">): Promise<LinkTargets> {
  const [pages, articles] = [
    await tx.page.findMany({ select: { slug: true, published: true } }),
    await tx.page.findMany({
      where: { slug: { startsWith: WIKI_ROOT_SLUG } },
      select: { slug: true, blocks: { where: { type: { in: TYPES_WITH_SECTIONS } }, select: { type: true, data: true } } },
    }),
  ];
  const sections = new Map(articles.map(({ slug, blocks }) => [slug, sectionsOf(blocks.map(({ type, data }) => ({ type, data: parsed(data) })))]));
  return new Map(pages.map(({ slug, published }) => [slug, { published, sections: sections.get(slug) ?? new Set<string>() }]));
}

// ---------------------------------------------------------------------------
// Links in a text
// ---------------------------------------------------------------------------

function linkWarnings({ slug, section }: WikiTarget, { slug: ownSlug, targets }: LinkContext): string[] {
  const page = targets.get(slug);
  // Whether a page outside the wiki is hidden or missing is not a key's business.
  if (!page || (!page.published && !isWikiSlug(slug))) {
    return [`Links to "${slug}", but there is no published page with that address, so the link does not work for readers.`];
  }
  const warnings: string[] = [];
  if (!page.published && slug !== ownSlug) warnings.push(`Links to "${slug}", which is hidden: the link starts to work when a person publishes that page.`);
  if (section !== null && isWikiSlug(slug) && !page.sections.has(section)) {
    const known = [...page.sections].filter(isHeadingId).slice(0, 30).map((id) => `#${id}`).join(", ");
    warnings.push(`Links to a section that "${slug}" does not have. ${known ? `It has these: ${known}.` : "It has no headings."}`);
  }
  return warnings;
}

/** Addresses in a text outside code, each one once: the target of `[Label](…)`,
 * a bare `https://…`, or the whole text where the field is an address itself. */
export function addressesIn(prose: string): string[] {
  const found = prose.matchAll(/\]\(\s*<?([^\s()<>]+)|\bhttps?:\/\/[^\s()<>[\]"']+|^\/[^\s()<>[\]"']*$/g);
  return [...new Set(Array.from(found, (match) => match[1] ?? match[0]))];
}

/** The page of this site an address leads to from the page `ownSlug`, found
 * the way a browser does it: `wiki/x` without a slash in front leads from
 * `/wiki/y` to `/wiki/wiki/x`. */
function targetOf(address: string, ownSlug: string): WikiTarget | null {
  const site = siteUrl();
  if (!URL.canParse(address, site + pagePath(ownSlug))) return null;
  const { origin, pathname, hash } = new URL(address, site + pagePath(ownSlug));
  if (origin !== site) return null;
  const slug = decoded(pathname.slice(1).replace(/\/$/, ""));
  // Outside the wiki there is more than pages: news, downloads, the program's own addresses.
  const canBePage = isPageSlug(slug) && !isReservedForRoutes(slug) && !RESERVED_SLUGS.has(slug);
  if (!canBePage && !isWikiSlug(slug.toLowerCase())) return null;
  return { slug, section: hash ? decoded(hash.slice(1)) : null };
}

/** Undoes the percent signs a browser writes for letters of other languages. */
function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/** The pages of this site a text links to, in either way of writing a link. */
export function linkTargetsIn(text: string, ownSlug: string): WikiTarget[] {
  return [
    ...findWikiLinks(text).flatMap((link) => link ?? []),
    ...addressesIn(withoutCode(text)).flatMap((address) => targetOf(address, ownSlug) ?? []),
  ];
}

// ---------------------------------------------------------------------------
// Everything else
// ---------------------------------------------------------------------------

const NO_WIKI_LINK =
  'Something in "[[…]]" is not a wiki link and is shown as it stands. The form is [[wiki/page|Label]], or [[wiki/page#section|Label]] for a heading on it.';

function markdownWarnings(markdown: string, prose: string, context: LinkContext): string[] {
  const messages = findWikiLinks(markdown).flatMap((link) => (link ? linkWarnings(link, context) : NO_WIKI_LINK));

  if (/<\/?[a-z][^<>\n]*>/i.test(prose.replace(/<(?:https?:|mailto:)[^<>\n]*>/gi, ""))) {
    messages.push("Text in angle brackets disappears outside code. Put commands in backticks; HTML does not work.");
  }
  if (/^ {0,3}#[ \t]/m.test(prose)) messages.push('"#" makes a second page title. Start sections with "##".');
  return messages;
}

/** Fields that are shown as they stand, without any formatting. */
const PLAIN_FIELD_RE = /\.(?:eyebrow|title|heading|label|question|headers\.\d+)$/;

function shortTextWarnings(path: string, text: string, prose: string): string[] {
  const messages: string[] = [];
  if (PLAIN_FIELD_RE.test(path) && /`|\*\*|\]\(/.test(text)) messages.push("This field has no formatting: backticks, stars and links are shown as they stand. Write plain words.");
  if (prose.includes("[[")) messages.push("[[…]] works in `markdown` fields only. Write [Label](/wiki/page) here.");
  if (/^ {0,3}(?:#{1,6}|[-*+]|\d{1,9}\.) /m.test(prose)) {
    messages.push("Headings and lists work in `markdown` fields only; this field is one piece of running text.");
  }
  return messages;
}

/** Checks every text in a block's data, or in a card. Quotes nothing but
 * addresses, so that no text of a page can pass for a remark of the site. */
export function textWarnings(path: string, value: unknown, context: LinkContext): WikiWarning[] {
  if (Array.isArray(value)) return value.flatMap((item, index) => textWarnings(`${path}.${index}`, item, context));
  if (typeof value === "string") {
    if (path.endsWith(".code")) return [];
    const prose = withoutCode(value);
    // The jump links of a `toc` block name the heading alone.
    const addresses = path.endsWith(".anchor") ? [`#${value}`] : addressesIn(prose);
    const messages = [
      ...(path.endsWith(".markdown") ? markdownWarnings(value, prose, context) : shortTextWarnings(path, value, prose)),
      ...addresses.flatMap((address) => targetOf(address, context.slug) ?? []).flatMap((target) => linkWarnings(target, context)),
    ];
    return [...new Set(messages)].map((message) => ({ field: path, message }));
  }
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, field]) => textWarnings(`${path}.${key}`, field, context));
}

/** The warnings in `after` that the page did not already give cause for. */
export function newWarnings(before: WikiWarning[], after: WikiWarning[]): WikiWarning[] {
  const known = new Set(before.map(({ field, message }) => `${field}\n${message}`));
  return after.filter(({ field, message }) => !known.has(`${field}\n${message}`));
}

