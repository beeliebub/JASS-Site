import { SitePage, sitePageMetadata } from "@/components/pages/site-page";

export const generateMetadata = () => sitePageMetadata("wiki");

export default function WikiPage() {
  return <SitePage slug="wiki" />;
}
