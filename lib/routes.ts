/**
 * Pure URL-mapping helpers with no DB import -- kept separate from
 * lib/content.ts (which pulls in the Prisma client, and therefore
 * better-sqlite3/node built-ins) so that client components, such as the
 * windows under /admin, can import them.
 */

import { isPageSlug, isReservedForRoutes } from "@/lib/page-slug";

/** Maps a Page's `slug` to the URL it actually renders at. The "home" sentinel
 * slug renders at "/" (see app/page.tsx), every other one at "/{slug}": the
 * fixed pages through a route file of their own, all others through
 * app/[...slug]. */
export function pagePath(slug: string): string {
  return slug === "home" ? "/" : `/${slug}`;
}

function normalizePathname(pathname: string): string {
  const segments: string[] = [];

  for (const segment of pathname.replace(/\\/g, "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }

  return `/${segments.join("/")}`.toLowerCase();
}

function isPanelPathname(pathname: string): boolean {
  let path = pathname;

  for (let i = 0; i < 6; i += 1) {
    const normalized = normalizePathname(path);
    if (normalized === "/panel" || normalized.startsWith("/panel/")) return true;

    try {
      const decoded = decodeURIComponent(path);
      if (decoded === path) return false;
      path = decoded;
    } catch {
      return false;
    }
  }

  const normalized = normalizePathname(path);
  return normalized === "/panel" || normalized.startsWith("/panel/");
}

/** Panel URLs are served by the separate daemon in production. */
export function isPanelPath(href: string): boolean {
  try {
    return isPanelPathname(new URL(href, "http://jass.invalid").pathname);
  } catch {
    return isPanelPathname(href.split(/[?#]/, 1)[0]);
  }
}

/** Resolves a NavItem's target URL: an external `href`, or the page it
 * points at via `pageId` (mutually exclusive, enforced at the API layer). */
export function navItemHref(item: { href: string | null; page: { slug: string } | null }): string {
  if (item.href) return item.href;
  if (item.page) return pagePath(item.page.slug);
  return "#";
}

/** The page of this site a link leads to, by its slug; null for everything that can't be one. */
export function pageSlugOf(href: string): string | null {
  const path = /^\/([^?#]*?)\/?(?:[?#].*)?$/.exec(href)?.[1];
  if (path === "") return "home";
  return path !== undefined && isPageSlug(path) ? path : null;
}

/** Whether a link leads to a page of this site that visitors can't open, because it is hidden or gone. `open` holds the addresses of those they can. */
export function leadsNowhere(href: string, open: ReadonlySet<string>): boolean {
  const slug = pageSlugOf(href);
  return slug !== null && slug !== "home" && !isReservedForRoutes(slug) && !open.has(slug);
}
