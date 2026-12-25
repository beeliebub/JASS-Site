import { redirect } from "next/navigation";
import { StaffPage } from "@/components/account/staff-page";
import { AdminSection } from "@/components/admin/page-parts";
import { describePage } from "@/lib/page-metadata";
import { getSession } from "@/lib/session";

export const generateMetadata = () => describePage({ title: "Server panel" });

/** Where the panel is installed it answers at this address itself (docs/DEPLOYMENT.md), and nobody sees this page. */
export default async function PanelFallbackPage() {
  if (!(await getSession())?.user) redirect("/login?next=%2Fpanel");

  return (
    <StaffPage title="Server panel" lead="The panel is not connected to this website, so there is nothing to see here yet.">
      <AdminSection title="What it is for">
        <p className="text">With the panel you can start, stop and watch the Minecraft server. It is a program of its own, which has to be installed on the server.</p>
      </AdminSection>
      <AdminSection title="If you look after the server">
        <p className="text">
          Install the panel, and take the last step of its installation as well: it connects the panel to this address. If it worked here before, that connection is
          what got lost.
        </p>
      </AdminSection>
      <AdminSection title="If you don’t">
        <div className="flex flex-col items-start gap-6">
          <p className="text">Ask the owner of the site. There is nothing you can do about it here.</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- leaves with a full page load, the way it was reached. */}
          <a href="/admin" className="go tone-primary">
            <span className="board">Back to Admin</span>
          </a>
        </div>
      </AdminSection>
    </StaffPage>
  );
}
