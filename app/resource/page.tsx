import type { Metadata } from "next";
import { SiteChrome } from "@/components/pages/site-chrome";
import { PackAdminPart } from "@/components/resource/pack-admin-part";
import { PackDownload } from "@/components/resource/pack-download";
import { getPageBySlug } from "@/lib/content";
import { resolvePageTheme } from "@/lib/custom-themes";
import { describePage } from "@/lib/page-metadata";
import { viewerIsAdmin } from "@/lib/session";
import { siteConfig } from "@/lib/site-config";
import { siteUrl } from "@/lib/site-url";
import { getPacks } from "@/lib/uploads";
import { parseHeaderContent } from "@/lib/validation/pages";

/** Every site has this page from the start, under the bare word "Resource". That stands for: nobody has named it yet. */
const titleOf = (page: { title: string } | null) => (page && page.title !== "Resource" ? page.title : "Resource pack");

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPageBySlug("resource");
  return describePage({ title: titleOf(page), description: page?.metaDescription?.trim() || `Download the ${siteConfig.name} resource pack.`, path: "/resource" });
}

export default async function ResourcePackPage() {
  const [page, packs, isAdmin] = await Promise.all([getPageBySlug("resource"), getPacks(), viewerIsAdmin()]);
  const theme = page ? await resolvePageTheme(page) : undefined;

  return (
    <SiteChrome theme={theme} headerContent={parseHeaderContent(page?.headerContent)}>
      <section className="cover tone-neutral">
        <div className="wrap">
          <div className="cover__text">
            <p className="cover__kind">Minecraft: Java Edition</p>
            <h1>{titleOf(page)}</h1>
            <p className="cover__lead">It changes how Minecraft looks and sounds while you play on this server.</p>
          </div>
        </div>
      </section>
      <PackDownload pack={packs.find(({ missing }) => !missing)} />
      {isAdmin && (
        <PackAdminPart
          packs={packs.map(({ id, filename, size, uploadedAt, sha1, uuid, active, missing }) => ({
            id,
            filename,
            size,
            uploadedAt: uploadedAt.toISOString(),
            sha1,
            uuid,
            active,
            downloadUrl: `${siteUrl()}/api/resource-pack/${id}`,
            missing,
          }))}
        />
      )}
    </SiteChrome>
  );
}
