/** The texts shared by the whole site, and the keys they are stored under. */
export const CONTENT_KEYS = {
  heroName: "hero.name",
  heroTagline: "hero.tagline",
  serverIp: "server.ip",
} as const;

export type SiteContent = Record<keyof typeof CONTENT_KEYS, string>;
