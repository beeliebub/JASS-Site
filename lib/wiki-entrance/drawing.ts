import vm from "node:vm";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import type { FieldError } from "@/lib/api-response";
import { siteUrl } from "@/lib/site-url";
import { WIKI_LIMITS } from "@/lib/validation/wiki";
import { findWikiLinks, rewriteWikiLinks, withoutCode } from "@/lib/wiki-links";
import { isRecord, textsIn } from "@/lib/wiki-entrance/read";
import { addressesIn, type WikiWarning } from "@/lib/wiki-entrance/warnings";

/**
 * Draws a page the way the site does (components/markdown.tsx) before it is
 * saved. Only the parser itself knows what a text turns into: a pattern that
 * looks for pictures disagrees with it somewhere, on escaped backticks for
 * example, and a few thousand harmless-looking signs can keep it busy for
 * minutes.
 */

/** While a page is drawn, here and again for each of its readers, every other visitor of the site waits. The longest page allowed, full of ordinary text, takes less than half of this. */
const MAX_MS = 1_000;
/** Beyond a few hundred the page can't be shown at all. */
const MAX_DEPTH = 100;
/** Short rows are filled up to the width of their table, so that a small text can become millions of cells and use up the server's memory. */
const MAX_CELLS = 20_000;
/** An address or a title is written once and shown at any number of short references: 20 KB of text could become a page of 30 MB. */
const MAX_ATTRIBUTES = WIKI_LIMITS.charactersPerPage;

const site = unified().use(remarkParse).use(remarkGfm).use(remarkRehype).freeze();

type TreeNode = {
  type: string;
  align?: readonly unknown[] | null;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: readonly TreeNode[];
};

function walk(node: TreeNode, visit: (node: TreeNode) => void, depth = 0) {
  if (depth > MAX_DEPTH) throw new Error("Nested too deeply.");
  visit(node);
  for (const child of node.children ?? []) walk(child, visit, depth + 1);
}

function draw(texts: readonly string[]) {
  const links: string[] = [];
  const pictures: string[] = [];
  let cells = 0;
  let headings = 0;
  let attributes = 0;
  for (const text of texts) {
    const tree = site.parse(rewriteWikiLinks(text, []));
    walk(tree, ({ type, align, children }) => {
      if (type === "table") cells += (align?.length ?? 0) * (children?.length ?? 0);
    });
    if (cells > MAX_CELLS) throw new Error("Too many cells.");
    walk(site.runSync(tree), ({ tagName = "", properties = {} }) => {
      if (tagName === "a") links.push(String(properties.href));
      if (tagName === "img") pictures.push(String(properties.src));
      if (/^h[1-6]$/.test(tagName)) headings += 1;
      for (const value of Object.values(properties)) attributes += typeof value === "string" ? value.length : 0;
    });
    if (attributes > MAX_ATTRIBUTES) throw new Error("Too many or too long addresses.");
  }
  return { links, pictures, headings };
}

/** The other website an address leads to. Where it is something else, an e-mail address for example, all of it. */
function elsewhere(address: string): string | null {
  if (!URL.canParse(address, siteUrl())) return address;
  const { host, href } = new URL(address, siteUrl());
  return host === new URL(siteUrl()).host ? null : host || href;
}

/** What a page shows and leads to from elsewhere. `parts` are the data of its blocks and its cards. Null if it would take the site too much time or memory. */
function drawPage(parts: readonly unknown[]): { pictures: Set<string>; sites: Set<string> } | null {
  const articles = parts.flatMap((part) => (isRecord(part) && typeof part.markdown === "string" ? part.markdown : []));
  const otherTexts = textsIn(parts.map((part) => (isRecord(part) ? { ...part, markdown: null } : part)));
  try {
    const { links, pictures, headings } = vm.runInNewContext("draw()", { draw: () => draw(articles) }, { timeout: MAX_MS }) as ReturnType<typeof draw>;
    const addresses = [...links, ...otherTexts.flatMap((text) => addressesIn(withoutCode(text)))];
    if (addresses.length + otherTexts.flatMap(findWikiLinks).length + headings > WIKI_LIMITS.linksPerPage) return null;
    return { pictures: new Set(pictures), sites: new Set(addresses.flatMap((address) => elsewhere(address) ?? [])) };
  } catch {
    return null;
  }
}

const shortened = (address: string) => (address.length > 100 ? `${address.slice(0, 100)}…` : address);

/** Compares how a page looks with how it would look. Where a picture comes
 * from decides who learns of every visitor and who can change it later, so
 * only a person can add one. Links to other websites are named. */
export function checkDrawing(before: readonly unknown[], after: readonly unknown[]): { issues: FieldError[]; warnings: WikiWarning[] } {
  const next = drawPage(after);
  if (!next) {
    const message = "The page is too complicated for the site to show. Nest less, keep tables small, use fewer links, headings and signs such as * _ [ and <, or split it into several pages.";
    return { issues: [{ field: "blocks", message, code: "custom" }], warnings: [] };
  }
  if (next.pictures.size + next.sites.size === 0) return { issues: [], warnings: [] };

  const present = drawPage(before);
  const added = (kind: "pictures" | "sites") => [...next[kind]].filter((address) => !present?.[kind].has(address)).map(shortened);
  return {
    issues: added("pictures").map((address) => ({
      field: "blocks",
      message: `Pictures are added by a person, in the browser. Those already on the page can stay or go. New here: ${address}`,
      code: "custom",
    })),
    warnings: added("sites").map((address) => ({ field: "blocks", message: `Links away from this site, to ${address}. Make sure that the owner wants it.` })),
  };
}
