const FALLBACK = "https://justasimpleserver.net";

/**
 * Public origin of this site, for links that must be absolute: link previews
 * and resource-pack download URLs. Every server install already has to set
 * AUTH_URL to exactly that, so it is the default here too; NEXT_PUBLIC_SITE_URL
 * overrides it for the unusual case where the two differ.
 *
 * Unset, empty (as in a fresh .env) and malformed values all fall through to
 * the next candidate, because a typo in a setting must not take pages down.
 */
export function siteUrl(): string {
  for (const candidate of [process.env.NEXT_PUBLIC_SITE_URL, process.env.AUTH_URL]) {
    if (candidate && URL.canParse(candidate)) return new URL(candidate).origin;
  }
  return FALLBACK;
}
