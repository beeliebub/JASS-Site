import type { Metadata } from "next";
import { formatPageTitle, siteConfig } from "@/lib/site-config";
import { getSiteSettings, type ResolvedSiteSettings } from "@/lib/site-settings";

/** The picture on every shared link (app/opengraph-image.tsx). Apps keep a copy of what they once fetched, so each picture an owner chooses has an address of its own. */
export function sharePictureUrl({ embedImageId, embedImageUrl }: ResolvedSiteSettings): string {
  return embedImageUrl ? `/opengraph-image?v=${embedImageId}` : "/share-picture.png";
}

/** What the front page is called in tabs and shared links until an owner writes something else under Admin > Settings. */
export const standardFrontTitle = (heroName: string) => `${heroName} — Minecraft server`;

type Described = {
  /** Without the name of the site, which is added for the browser's tab. */
  title: string;
  /** Title of the tab as it is to stand there, for the front page. */
  tabTitle?: string;
  description?: string | null;
  /** The one address of this content. Left out for pages that are of no use in a search engine. */
  path?: string;
  publishedAt?: Date;
};

export const NOT_FOUND_METADATA: Metadata = { title: "Page not found", robots: { index: false } };

/** What the tab, search engines and the preview of a shared link say about one address. */
export async function describePage({ title, tabTitle, description, path, publishedAt }: Described): Promise<Metadata> {
  const settings = await getSiteSettings();
  // What a page says about itself comes first, then what an owner wrote for the whole site.
  const text = description?.trim() || settings.embedDescription?.trim() || siteConfig.description;
  const share = { title, description: text, images: [{ url: sharePictureUrl(settings), width: 1200, height: 630, alt: `${siteConfig.name}, a Minecraft server` }] };

  return {
    title: tabTitle ?? formatPageTitle(title, settings.pageTitleSuffix ?? siteConfig.name),
    description: text,
    ...(path ? { alternates: { canonical: path } } : { robots: { index: false } }),
    openGraph: {
      ...share,
      ...(path ? { url: path } : {}),
      siteName: siteConfig.name,
      locale: "en_US",
      ...(publishedAt ? { type: "article", publishedTime: publishedAt.toISOString() } : { type: "website" }),
    },
    twitter: { card: "summary_large_image", ...share },
  };
}
