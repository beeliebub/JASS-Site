import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { SitePage, sitePageMetadata } from "@/components/pages/site-page";

// Every address that has no folder of its own under app/ ends up here.
type Props = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return sitePageMetadata((await params).slug.join("/"));
}

export default async function CustomPage({ params }: Props) {
  const slug = (await params).slug.join("/");
  if (slug === "home") permanentRedirect("/");
  return <SitePage slug={slug} />;
}
