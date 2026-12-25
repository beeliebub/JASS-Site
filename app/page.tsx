import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { SitePage } from "@/components/pages/site-page";
import { getSiteContent, getVisiblePage } from "@/lib/content";
import { describePage, standardFrontTitle } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import { getSiteSettings } from "@/lib/site-settings";
import { siteUrl } from "@/lib/site-url";

/** The address people share most. An owner can give it a title of its own in the site settings. */
export async function generateMetadata(): Promise<Metadata> {
  const [{ heroName }, page, { embedTitle }] = await Promise.all([getSiteContent(), getVisiblePage("home"), getSiteSettings()]);
  const title = embedTitle?.trim() || standardFrontTitle(heroName);
  return describePage({ title, tabTitle: title, description: page?.metaDescription, path: "/" });
}

export default function Home() {
  return (
    <>
      <JsonLd data={{ "@type": "WebSite", name: siteConfig.name, url: siteUrl() }} />
      <SitePage slug="home" />
    </>
  );
}
