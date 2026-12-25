import { getSiteContent } from "@/lib/content";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/lib/site-config";
import { getSiteSettings, getWikiHouseRules } from "@/lib/site-settings";
import { buildWikiGuide } from "@/lib/wiki-entrance/guide";
import { countWikiPages } from "@/lib/wiki-entrance/read";
import { noSuchMethod, pagesAdminUrl, wikiEntranceUrl, withWikiKey } from "@/lib/wiki-entrance/request";

export const dynamic = "force-dynamic";
export { noSuchMethod as DELETE, noSuchMethod as PATCH, noSuchMethod as POST, noSuchMethod as PUT };

/** The guide: plain Markdown instead of the usual JSON envelope, because it is
 * text to be read and nothing in it is for a program to pick apart. */
export const GET = withWikiKey(async (_request, key) => {
  const [pageCount, hiddenPageCount, settings, content, houseRules] = await Promise.all([
    countWikiPages(prisma),
    countWikiPages(prisma, { published: false }),
    getSiteSettings(),
    getSiteContent(),
    getWikiHouseRules(),
  ]);

  const guide = buildWikiGuide({
    siteName: siteConfig.name,
    serverAddress: content.serverIp,
    entranceUrl: wikiEntranceUrl(),
    pagesAdminUrl: pagesAdminUrl(),
    keyName: key.name,
    editingEnabled: settings.editingEnabled,
    pageCount,
    hiddenPageCount,
    houseRules,
  });
  return new Response(guide, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
});
