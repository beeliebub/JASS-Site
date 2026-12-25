import { addressFromTitle } from "@/lib/address-from-title";
import { PAGE_SLUG_MAX_LENGTH } from "@/lib/page-slug";
import type { HeaderContent } from "@/lib/validation/pages";

/** What the list under Admin > Pages has to know about a page. */
export type ManagedPage = {
  id: string;
  slug: string;
  title: string;
  metaDescription: string | null;
  published: boolean;
  /** A fixed part of the site: it can't be hidden, deleted or moved to another address. */
  protected: boolean;
  theme: string | null;
  customThemeId: string | null;
  headerContent: HeaderContent | null;
  redirectUrl: string | null;
  /** Menu entries that would go with it. */
  menuEntries: number;
  /** Whether visitors find it in the menu, by whatever kind of entry. */
  inMenu: boolean;
};

export const BAD_ADDRESS = "An address has one to three parts, such as events or wiki/games/parkour.";

/** Turns whatever was typed into an address: "/Wiki/Land claims/" becomes "wiki/land-claims". */
export function tidyAddress(typed: string): string {
  return typed.split("/").map(addressFromTitle).filter(Boolean).join("/").slice(0, PAGE_SLUG_MAX_LENGTH).replace(/[-/]+$/, "");
}

/** The pages by the address of the page they stand below, which is the nearest one there is. Those on their own are under "". */
export function byParent(pages: readonly ManagedPage[]): Map<string, ManagedPage[]> {
  const addresses = new Set(pages.map(({ slug }) => slug));
  const groups = new Map<string, ManagedPage[]>();
  for (const page of [...pages].sort((a, b) => Number(b.slug === "home") - Number(a.slug === "home") || a.title.localeCompare(b.title))) {
    const above = page.slug.split("/").slice(0, -1);
    while (above.length > 0 && !addresses.has(above.join("/"))) above.pop();
    const parent = above.join("/");
    groups.set(parent, [...(groups.get(parent) ?? []), page]);
  }
  return groups;
}
