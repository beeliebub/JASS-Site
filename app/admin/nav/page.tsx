import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { MenuEntry } from "@/components/admin/menu/entry-dialog";
import { MenuAdmin } from "@/components/admin/menu/menu-admin";
import { getNavTree, getPages, PROGRAM_PAGES } from "@/lib/content";
import { navItemHref } from "@/lib/routes";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Menu — Admin" };

type StoredEntry = Omit<Awaited<ReturnType<typeof getNavTree>>[number], "children">;

const describe = ({ id, label, href, pageId, page, parentId }: StoredEntry): MenuEntry => ({
  id,
  label,
  href,
  pageId,
  parentId,
  leadsTo: href || page ? navItemHref({ href, page }) : null,
  hidden: page?.published === false,
});

export default async function AdminMenuPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const [stored, pages] = await Promise.all([getNavTree(), getPages()]);
  const menu = stored.map((entry) => ({ ...describe(entry), children: entry.children.map(describe) }));
  const chosen = new Set(menu.flatMap((entry) => [entry, ...entry.children]).map(({ pageId }) => pageId));
  // An address that only leads elsewhere, or belongs to the program, is no choice, unless an entry has it already.
  const choices = pages.filter(({ id, slug, redirectUrl }) => chosen.has(id) || (!redirectUrl && !PROGRAM_PAGES.includes(slug)));

  return <MenuAdmin menu={menu} pages={choices.map(({ id, slug, title, published }) => ({ id, slug, title, published }))} />;
}
