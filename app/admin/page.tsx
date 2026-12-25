import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminPage, AdminSection, Item, ItemList, Notice, ITEM_LINK } from "@/components/admin/page-parts";
import { adminSectionsFor } from "@/lib/admin-sections";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminOverviewPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  return (
    <AdminPage title="Admin" intro={`Signed in as ${session.user.email}.`}>
      <Notice>
        <p>
          <strong>Texts are changed on the pages themselves.</strong> Switch on “Edit” at the top, then go to any page: everything you can
          change there gets a dashed outline. Click it, type, and press “Save”. Visitors see it at once, and you can undo it under Changes.
        </p>
      </Notice>
      {adminSectionsFor(session.user.role).map(({ title, sections }) => (
        <AdminSection key={title} title={title}>
          <ItemList label={title} paired>
            {sections.map(({ href, title: name, text }) => (
              <Item
                key={href}
                title={
                  <Link href={href} className={ITEM_LINK}>
                    {name}
                  </Link>
                }
                details={text}
              />
            ))}
            {title === "The site itself" && (
              <Item
                title={
                  // The panel is a separate program that answers under the same address, so this has to be a full page load.
                  // eslint-disable-next-line @next/next/no-html-link-for-pages
                  <a href="/panel" className={ITEM_LINK}>
                    Server panel
                  </a>
                }
                details="Start, stop and watch the Minecraft server. Who may do that is decided in the panel."
              />
            )}
          </ItemList>
        </AdminSection>
      ))}
    </AdminPage>
  );
}
