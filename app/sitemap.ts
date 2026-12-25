import type { MetadataRoute } from "next";
import { getPublicAddresses } from "@/lib/content";
import { siteUrl } from "@/lib/site-url";

// The address of the site is a setting of the server it runs on, unknown when it is built.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteUrl();
  return (await getPublicAddresses()).map(({ path, lastModified }) => ({ url: origin + path, lastModified }));
}
