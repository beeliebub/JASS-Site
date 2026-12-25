import { SitePage, sitePageMetadata } from "@/components/pages/site-page";

export const generateMetadata = () => sitePageMetadata("rules");

export default function RulesPage() {
  return <SitePage slug="rules" />;
}
