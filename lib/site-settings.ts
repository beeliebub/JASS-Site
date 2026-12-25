import fs from "node:fs";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { imagePath, imageUrl } from "@/lib/uploads";

/**
 * Server-only data layer for site-wide settings (the lock on all changes, the
 * tab icon and link previews). They live in one row with a fixed id, which only
 * the first change creates: reading never writes, because every request reads them.
 */

export const SITE_SETTINGS_ID = "singleton";

export type ResolvedSiteSettings = {
  faviconImageId: string | null;
  faviconUrl: string | null;
  embedImageId: string | null;
  embedImageUrl: string | null;
  embedTitle: string | null;
  embedDescription: string | null;
  pageTitleSuffix: string | null;
  editingEnabled: boolean;
};

/** The address of a chosen picture. Null if its file is gone: the site then shows its standard one instead of a gap. */
function addressOf(image: { sha1: string; ext: string } | null | undefined): string | null {
  return image && fs.existsSync(imagePath(image.sha1, image.ext)) ? imageUrl(image) : null;
}

export const getSiteSettings = cache(async (): Promise<ResolvedSiteSettings> => {
  const settings = await prisma.siteSettings.findUnique({
    where: { id: SITE_SETTINGS_ID },
    include: { faviconImage: true, embedImage: true },
  });

  return {
    faviconImageId: settings?.faviconImageId ?? null,
    faviconUrl: addressOf(settings?.faviconImage),
    embedImageId: settings?.embedImageId ?? null,
    embedImageUrl: addressOf(settings?.embedImage),
    embedTitle: settings?.embedTitle ?? null,
    embedDescription: settings?.embedDescription ?? null,
    pageTitleSuffix: settings?.pageTitleSuffix ?? null,
    editingEnabled: settings?.editingEnabled ?? true,
  };
});

/** What an owner tells the assistant that updates the wiki. It is not among the settings above, because no page needs it. */
export async function getWikiHouseRules(): Promise<string | null> {
  const settings = await prisma.siteSettings.findUnique({ where: { id: SITE_SETTINGS_ID }, select: { wikiHouseRules: true } });
  return settings?.wikiHouseRules ?? null;
}

/** The file of the owner's picture for shared links, for app/opengraph-image.tsx. */
export async function getSharePictureFile(): Promise<string | null> {
  const settings = await prisma.siteSettings.findUnique({ where: { id: SITE_SETTINGS_ID }, select: { embedImage: true } });
  const image = settings?.embedImage;
  return image ? imagePath(image.sha1, image.ext) : null;
}
