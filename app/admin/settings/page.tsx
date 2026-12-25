import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LockedNotice } from "@/components/admin/locked-notice";
import { AdminPage } from "@/components/admin/page-parts";
import { Backups } from "@/components/admin/site-settings/backups";
import { Basics } from "@/components/admin/site-settings/basics";
import { BrowserTab } from "@/components/admin/site-settings/browser-tab";
import { Lock } from "@/components/admin/site-settings/lock";
import { SharedLinks } from "@/components/admin/site-settings/shared-links";
import { getBackupState } from "@/lib/backups";
import { getPageBySlug, getSiteContent } from "@/lib/content";
import { sharePictureUrl, standardFrontTitle } from "@/lib/page-metadata";
import { isOwnerRole } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = { title: "Settings — Admin" };

export default async function AdminSettingsPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");
  const isOwner = isOwnerRole(session.user.role);

  const [settings, content, frontPage, rules, backups] = await Promise.all([getSiteSettings(), getSiteContent(), getPageBySlug("home"), getPageBySlug("rules"), getBackupState()]);
  const standardTitle = standardFrontTitle(content.heroName);

  return (
    <AdminPage
      title="Settings"
      intro={
        <>
          For the site as a whole. What you change here can be undone under{" "}
          <Link href="/admin/audit-log" className="link">
            Admin &gt; Changes
          </Link>
          .
        </>
      }
    >
      <LockedNotice>{isOwner ? <a href="#lock" className="link">Unlock the site further down.</a> : "Only an owner or developer can unlock the site."}</LockedNotice>
      <Basics content={content} />
      <BrowserTab settings={settings} examplePage={rules?.title ?? "Rules"} frontTitle={settings.embedTitle ?? standardTitle} />
      <SharedLinks settings={settings} pictureUrl={sharePictureUrl(settings)} standardTitle={standardTitle} frontDescription={frontPage?.metaDescription?.trim() || null} />
      {isOwner && <Lock />}
      {backups && <Backups backups={backups} canDownload={isOwner} />}
    </AdminPage>
  );
}
