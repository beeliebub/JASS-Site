import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WikiAssistantAdmin } from "@/components/admin/wiki-assistant-admin";
import { prisma } from "@/lib/prisma";
import { isOwnerRole } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { siteConfig } from "@/lib/site-config";
import { getWikiHouseRules } from "@/lib/site-settings";
import { wikiEntranceUrl } from "@/lib/wiki-entrance/request";

export const metadata: Metadata = { title: "Wiki assistant — Admin" };

export default async function WikiAssistantPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");
  // The routes behind this page check it again for themselves.
  if (!isOwnerRole(session.user.role)) redirect("/admin");

  const [keys, houseRules] = await Promise.all([
    prisma.wikiKey.findMany({
      select: { id: true, name: true, createdAt: true, createdBy: true, lastUsedAt: true },
      orderBy: { createdAt: "asc" },
    }),
    getWikiHouseRules(),
  ]);

  return (
    <WikiAssistantAdmin
      connection={{ siteName: siteConfig.name, entranceUrl: wikiEntranceUrl() }}
      initialHouseRules={houseRules ?? ""}
      initialKeys={keys.map((key) => ({ ...key, createdAt: key.createdAt.toISOString(), lastUsedAt: key.lastUsedAt?.toISOString() ?? null }))}
    />
  );
}
