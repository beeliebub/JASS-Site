import type { Prisma } from "@/app/generated/prisma/client";
import { siteUrl } from "@/lib/site-url";

type RedirectClient = Pick<Prisma.TransactionClient, "page">;

const siteOf = ({ host }: URL) => host.replace(/^www\./, "");

/** The page of this site that an address leads to, or null for one that leads elsewhere. */
function redirectTargetSlug(value: string): string | null {
  try {
    const target = new URL(value, siteUrl());
    // People also paste the whole address of one of their own pages, as their browser shows it.
    if (siteOf(target) !== siteOf(new URL(siteUrl()))) return null;
    const withoutSlashes = target.pathname.replace(/^\/+|\/+$/g, "");
    if (!withoutSlashes) return "home";
    return decodeURIComponent(withoutSlashes);
  } catch {
    return null;
  }
}

/**
 * Follows the redirects between pages through the transaction client and
 * reports a cycle or an overlong redirect chain. The addresses of other sites
 * do not point back into this page table, so they need no cycle lookup.
 */
export async function findRedirectCycle(
  client: RedirectClient,
  {
    pageId,
    pageSlug,
    redirectUrl,
  }: { pageId: string; pageSlug?: string; redirectUrl: string | null | undefined },
): Promise<string | null> {
  if (!redirectUrl) return null;

  const visited = new Map<string, string>([[pageId, pageSlug ?? "current page"]]);
  let nextUrl: string | null = redirectUrl;

  for (let hop = 0; hop < 10; hop += 1) {
    const targetSlug = redirectTargetSlug(nextUrl);
    if (!targetSlug) return null;

    // During a create, rename, or undo, the candidate page's new slug is not
    // necessarily present in the transaction's pre-write lookup state.
    if (pageSlug && targetSlug === pageSlug) {
      const path = [...visited.values(), targetSlug].join(" → ");
      return `This would send visitors in a circle (${path}).`;
    }

    const target = await client.page.findUnique({
      where: { slug: targetSlug },
      select: { id: true, slug: true, redirectUrl: true },
    });
    if (!target) return null;

    if (visited.has(target.id)) {
      const path = [...visited.values(), target.slug].join(" → ");
      return `This would send visitors in a circle (${path}).`;
    }

    visited.set(target.id, target.slug);
    if (!target.redirectUrl) return null;
    nextUrl = target.redirectUrl;
  }

  return "This would send visitors on from address to address, more than ten times.";
}
