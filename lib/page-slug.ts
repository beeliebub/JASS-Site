/**
 * The page slug rule. Kept free of zod (see lib/block-types.ts) because wiki
 * links are checked against it wherever markdown is rendered.
 */
export const PAGE_SLUG_MAX_LENGTH = 80;
export const PAGE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$/;

export function isPageSlug(value: string): boolean {
  return value.length <= PAGE_SLUG_MAX_LENGTH && PAGE_SLUG_PATTERN.test(value);
}

const ROUTE_SEGMENTS = new Set(["admin", "api", "login", "account", "news", "resource", "panel"]);

/** Everything below these addresses is made by the program and can't be a page. */
export function isReservedForRoutes(slug: string): boolean {
  return slug.includes("/") && ROUTE_SEGMENTS.has(slug.split("/", 1)[0]);
}
