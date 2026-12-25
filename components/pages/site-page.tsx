import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { PageRenderer } from "@/components/pages/page-renderer";
import { PanelDocumentRedirect } from "@/components/pages/panel-document-redirect";
import { SiteChrome } from "@/components/pages/site-chrome";
import { getPagesAbove, getVisiblePage } from "@/lib/content";
import { resolvePageTheme } from "@/lib/custom-themes";
import { describePage, NOT_FOUND_METADATA } from "@/lib/page-metadata";
import { isPanelPath, pagePath } from "@/lib/routes";
import { siteUrl } from "@/lib/site-url";
import { parseHeaderContent } from "@/lib/validation/pages";

export async function sitePageMetadata(slug: string): Promise<Metadata> {
  const page = await getVisiblePage(slug);
  if (!page) return NOT_FOUND_METADATA;
  return describePage({
    title: page.title,
    description: page.metaDescription,
    path: page.published && !page.redirectUrl ? pagePath(page.slug) : undefined,
  });
}

/** Any page that is built from blocks, whichever address it has. */
export async function SitePage({ slug }: { slug: string }) {
  const page = await getVisiblePage(slug);
  if (!page) notFound();

  // `redirect()` works by throwing, so it must not end up inside a try block.
  if (page.redirectUrl && page.published) {
    // The panel is another program behind the same address: it needs a real page load.
    if (isPanelPath(page.redirectUrl)) return <PanelDocumentRedirect href={page.redirectUrl} />;
    redirect(page.redirectUrl);
  }

  const [theme, above] = await Promise.all([resolvePageTheme(page), getPagesAbove(page.slug)]);

  return (
    <SiteChrome theme={theme} headerContent={parseHeaderContent(page.headerContent)}>
      {!page.published && (
        // As high as with the button that joins it (components/pages/page-blocks.tsx), so that nothing below it jumps.
        <p id="hidden-page" className="note-bar flex min-h-14 flex-wrap items-center justify-center gap-x-3 gap-y-2 pointer-coarse:min-h-16">
          <span>
            Hidden page: only admins can see it.
            {page.redirectUrl && (
              <>
                {" "}
                Once published, it leads to <code className="font-mono">{page.redirectUrl}</code>.
              </>
            )}
          </span>
        </p>
      )}
      {page.published && above.length > 0 && (
        <JsonLd
          data={{
            "@type": "BreadcrumbList",
            itemListElement: [...above, page].map(({ slug: address, title }, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: title,
              item: siteUrl() + pagePath(address),
            })),
          }}
        />
      )}
      <PageRenderer page={page} above={above} />
    </SiteChrome>
  );
}
