import { PAGE_SLUG_MAX_LENGTH } from "@/lib/page-slug";

/** "Land claims & trust" becomes "land-claims-trust": a first proposal for the address of a page or a post. */
export function addressFromTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, PAGE_SLUG_MAX_LENGTH)
    .replace(/^-+|-+$/g, "");
}
