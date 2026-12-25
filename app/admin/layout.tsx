import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteChrome } from "@/components/pages/site-chrome";

export const metadata: Metadata = { robots: { index: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <SiteChrome ending="none">{children}</SiteChrome>;
}
