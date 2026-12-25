import type { ReactNode } from "react";
import { DeleteButton } from "@/components/admin/list-controls";
import type { ManagedPage } from "@/components/admin/pages/managed-page";
import { Item, ITEM_LINK } from "@/components/admin/page-parts";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Button } from "@/components/ui/button";
import { pagePath } from "@/lib/routes";

/** The button that opens a page's settings, for the focus to come back to. */
export const settingsButton = (id: string) => `settings-of-${id}`;

/** What is unusual about a page, in words. Most are simply there for everybody, and that isn't worth a line in each row. */
function noteOn({ slug, published, protected: builtIn, redirectUrl, inMenu }: ManagedPage): string | null {
  if (redirectUrl) return published ? `Leads to ${redirectUrl}` : `Hidden. Once published, it leads to ${redirectUrl}`;
  if (!published) return "Hidden, only admins can see it";
  // For a page below another one that is the normal case: the link to it stands up there.
  return builtIn || inMenu || slug.includes("/") ? null : "Not in the menu";
}

type PageRowProps = {
  page: ManagedPage;
  /** The name of the theme it has of its own. */
  theme?: string;
  locked: boolean;
  onSettings: () => void;
  onPublish: (published: boolean) => void;
  onDelete: () => void;
  /** The pages below this one. */
  children?: ReactNode;
};

export function PageRow({ page, theme, locked, onSettings, onPublish, onDelete, children }: PageRowProps) {
  const { id, slug, title, published } = page;
  const note = noteOn(page);
  return (
    <Item
      title={
        <PanelAwareLink href={pagePath(slug)} className={ITEM_LINK}>
          {title}
        </PanelAwareLink>
      }
      details={
        <>
          <span className="font-mono">{pagePath(slug)}</span>
          {note && <span className={published ? undefined : "font-semibold text-foreground"}>{note}</span>}
          {theme && <span>Theme: {theme}</span>}
        </>
      }
      actions={
        <>
          <Button id={settingsButton(id)} size="sm" disabled={locked} onClick={onSettings} aria-label={`Settings of “${title}”`}>
            Settings
          </Button>
          {(!page.protected || !published) && (
            <Button
              size="sm"
              disabled={locked}
              variant={published ? "secondary" : "primary"}
              // The second half of a double click would take back what the first one did.
              onClick={(event) => event.detail < 2 && onPublish(!published)}
              aria-label={`${published ? "Hide" : "Publish"} “${title}”`}
              className="md:min-w-20"
            >
              {published ? "Hide" : "Publish"}
            </Button>
          )}
          {page.protected ? (
            // As wide as the two buttons that a page of this kind doesn't have, so that the others stay in line.
            <span className="text-sm text-muted md:w-31">Built-in page</span>
          ) : (
            <DeleteButton label={`Delete “${title}”`} disabled={locked} onClick={onDelete} />
          )}
        </>
      }
    >
      {children}
    </Item>
  );
}
