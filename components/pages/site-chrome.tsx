import { cache, type ReactNode } from "react";
import { EditModeToggle } from "@/components/admin/edit-mode-toggle";
import { Ending, Strata } from "@/components/plates/ground";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader, type MenuEntry } from "@/components/site-header";
import { ServerStatusList } from "@/components/status/server-status-list";
import { adminSectionsFor } from "@/lib/admin-sections";
import { getMenu, getSiteContent } from "@/lib/content";
import { getPickableThemes, type PageTheme } from "@/lib/custom-themes";
import { isAdminRole } from "@/lib/roles";
import { navItemHref } from "@/lib/routes";
import { getSession } from "@/lib/session";
import { siteConfig } from "@/lib/site-config";
import { THEME_IDS, THEMES } from "@/lib/themes";
import type { HeaderContent } from "@/lib/validation/pages";

type SiteChromeProps = {
  /** A theme that this page has no matter what the visitor chose. */
  theme?: PageTheme | null;
  headerContent?: HeaderContent | null;
  /** How the page ends: somebody waves goodbye, only the ground, or nothing. */
  ending?: "goodbye" | "ground" | "none";
  children: ReactNode;
};

/** Next.js sends app/not-found.tsx along with every page. Its frame asks the database for nothing that this one already has. */
const getFrameContent = cache(() => Promise.all([getSession(), getMenu(), getSiteContent(), getPickableThemes()]));

/**
 * The frame around every page: header, content, footer. It is part of each page
 * and not of app/layout.tsx, because a page with a theme of its own colors the
 * header and footer too, and the layout can't know which page it is showing.
 */
export async function SiteChrome({ theme, headerContent, ending = "goodbye", children }: SiteChromeProps) {
  const [session, menu, site, ownThemes] = await getFrameContent();
  const role = session?.user?.role;
  const isAdmin = isAdminRole(role);

  const entries = menu.map((entry): MenuEntry => ({
    id: entry.id,
    label: entry.label,
    href: entry.href || entry.page ? navItemHref(entry) : null,
    children: entry.children.map((child) => ({ id: child.id, label: child.label, href: navItemHref(child) })),
  }));
  const admin: MenuEntry = {
    id: "admin",
    label: "Admin",
    href: "/admin",
    children: adminSectionsFor(role).flatMap(({ sections }) => sections.map(({ href, title }) => ({ id: href, label: title, href }))),
  };

  return (
    <div className="page" data-theme={theme?.key}>
      {/* In here it is replaced along with the page, so it is what the Tab key reaches first after every link, too. */}
      <a href="#main-content" className="skip">
        Skip to content
      </a>
      {theme?.css && (
        <style href={theme.key} precedence="themes">
          {theme.css}
        </style>
      )}
      <SiteHeader
        name={siteConfig.name}
        entries={isAdmin ? [...entries, admin] : entries}
        slot={headerContent?.kind === "status" ? <ServerStatusList servers={[headerContent]} own={null} /> : headerContent?.kind === "text" ? headerContent.text : null}
        tools={isAdmin && <EditModeToggle />}
      />
      <main id="main-content" className="page__main">
        {children}
      </main>
      {ending === "goodbye" ? <Ending /> : ending === "ground" && <Strata />}
      <SiteFooter name={siteConfig.name} entries={entries} address={site.serverIp} themes={[...THEME_IDS.map((id) => ({ key: id as string, name: THEMES[id].label })), ...ownThemes.map(({ key, name }) => ({ key, name }))]} />
    </div>
  );
}
