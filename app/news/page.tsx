import { SitePage, sitePageMetadata } from "@/components/pages/site-page";

export const generateMetadata = () => sitePageMetadata("news");

export default function NewsPage() {
  return <SitePage slug="news" />;
}
