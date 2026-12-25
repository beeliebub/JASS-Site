import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PagesAdmin } from "@/components/admin/pages/pages-admin";
import { getNavTree, getPages, PROGRAM_PAGES } from "@/lib/content";
import { getCustomThemes } from "@/lib/custom-themes";
import { navItemHref, pagePath } from "@/lib/routes";
import { getSession } from "@/lib/session";
import { parseHeaderContent } from "@/lib/validation/pages";

export const metadata: Metadata = { title: "Pages — Admin" };

/** `?settings=` names the page whose settings are open. Pages in edit mode lead there. */
export default async function AdminPagesPage({ searchParams }: { searchParams: Promise<{ settings?: string | string[] }> }) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const [{ settings }, pages, menu, ownThemes] = await Promise.all([searchParams, getPages(), getNavTree(), getCustomThemes()]);
  const inMenu = new Set(menu.flatMap((entry) => [entry, ...entry.children]).map(navItemHref));

  return (
    <PagesAdmin
      pages={pages
        .filter(({ slug }) => !PROGRAM_PAGES.includes(slug))
        .map(({ id, slug, title, metaDescription, published, protected: builtIn, theme, customThemeId, headerContent, redirectUrl, _count }) => ({
          id,
          slug,
          title,
          metaDescription,
          published,
          protected: builtIn,
          theme,
          customThemeId,
          headerContent: parseHeaderContent(headerContent),
          redirectUrl,
          menuEntries: _count.navItems,
          inMenu: inMenu.has(pagePath(slug)),
        }))}
      ownThemes={ownThemes.map(({ id, name }) => ({ id, name }))}
      opened={typeof settings === "string" ? settings : undefined}
    />
  );
}
