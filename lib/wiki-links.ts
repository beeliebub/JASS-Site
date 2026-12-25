import { splitCode } from "@/lib/markdown-code";
import { pagePath } from "@/lib/routes";
import { isPageSlug } from "@/lib/page-slug";
import { isHeadingId } from "@/lib/wiki-headings";

export type WikiPageReference = {
  slug: string;
  title: string;
};

/** A place in the wiki: a page, or a heading on it by its id (lib/wiki-headings.ts). */
export type WikiTarget = {
  slug: string;
  section: string | null;
};

export type ParsedWikiLink = WikiTarget & {
  label: string;
};

/** `[[wiki/page|Label]]` or `[[wiki/page#section|Label]]`, both also without a label. */
function parseWikiLink(source: string): ParsedWikiLink | null {
  const match = /^\[\[([^[\]|]+)(?:\|([^[\]]+))?\]\]$/.exec(source);
  if (!match) return null;

  const [slug, section = null, ...rest] = match[1].split("#");
  if (!isPageSlug(slug) || (section !== null && !isHeadingId(section)) || rest.length > 0) return null;
  const label = match[2] ?? match[1];
  if (!label.trim()) return null;
  return { slug, section, label };
}

function escapeMarkdownLabel(label: string): string {
  return label.replace(/\\/g, "\\\\").replace(/([\[\]])/g, "\\$1").replace(/\r?\n/g, " ");
}

/** Calls `replace` for every `[[…]]` outside code, valid or not. A link shown
 * as an example inside backticks or a fence stays an example. */
function replaceDoubleBrackets(markdown: string, replace: (source: string) => string): string {
  return splitCode(markdown)
    .map((part) => (part.code ? part.text : part.text.replace(/\[\[[^[\]]+\]\]/g, replace)))
    .join("");
}

/** Rewrites wiki-link syntax while preserving fenced and inline code spans. */
export function rewriteWikiLinks(markdown: string, pages: readonly WikiPageReference[]): string {
  const pageMap = new Map(pages.map((page) => [page.slug, page]));
  return replaceDoubleBrackets(markdown, (source) => {
    const link = parseWikiLink(source);
    if (!link) return source;
    const target = pageMap.get(link.slug);
    const address = target ? pagePath(target.slug) + (link.section ? `#${link.section}` : "") : "#wiki-missing";
    return `[${escapeMarkdownLabel(link.label)}](${address})`;
  });
}

/** Everything in a text that is written like a wiki link, null where the syntax is wrong. */
export function findWikiLinks(markdown: string): (ParsedWikiLink | null)[] {
  const found: (ParsedWikiLink | null)[] = [];
  replaceDoubleBrackets(markdown, (source) => {
    found.push(parseWikiLink(source));
    return source;
  });
  return found;
}

/** The same text without fenced and inline code. */
export function withoutCode(markdown: string): string {
  return splitCode(markdown)
    .map((part) => (part.code ? " " : part.text))
    .join("");
}
