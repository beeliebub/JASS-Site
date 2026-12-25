import { z } from "zod";

/**
 * Site-wide settings (editing access, favicon, and link-share/embed defaults).
 * Whether the chosen pictures exist is checked with the change itself
 * (app/api/site-settings/route.ts).
 *
 * 70/200 char caps match standard OG/Twitter card title/description limits.
 */
export const siteSettingsUpdateSchema = z.object({
  faviconImageId: z.string().min(1).nullable().optional(),
  embedImageId: z.string().min(1).nullable().optional(),
  embedTitle: z.string().max(70).nullable().optional(),
  embedDescription: z.string().max(200).nullable().optional(),
  pageTitleSuffix: z.string().max(40).nullable().optional(),
  editingEnabled: z.boolean().optional(),
  wikiHouseRules: z.string().trim().max(4000).nullable().optional(),
});

/**
 * Settings that only an OWNER may change, through the settings route as well
 * as by undoing an older change. They also stay changeable while editing is
 * locked: one of them is the lock.
 */
export const OWNER_ONLY_SETTINGS = ["editingEnabled", "wikiHouseRules"] as const satisfies readonly (keyof SiteSettingsUpdateInput)[];

export type SiteSettingsUpdateInput = z.infer<typeof siteSettingsUpdateSchema>;
