/** What the site calls itself where nobody has written anything else yet. */
export const siteConfig = {
  name: "JASS",
  tagline: "Just A Simple Server — survival worth logging back into.",
  description:
    "JASS is a Minecraft: Java Edition survival server. Copy the address, read the rules and look up commands in the wiki.",
  ip: "justasimpleserver.net",
} as const;

/** Title of a browser tab: "Rules — JASS". An admin can choose the part behind the dash. */
export function formatPageTitle(title: string, suffix: string): string {
  return `${title} — ${suffix}`;
}
