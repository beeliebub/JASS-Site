"use client";

import Link from "next/link";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { editorLink, useBackFromEditor } from "@/components/admin/editor-link";
import { DeleteButton } from "@/components/admin/list-controls";
import { LockedNotice } from "@/components/admin/locked-notice";
import { UsedOn } from "@/components/admin/page-links";
import { AdminPage, EmptyNote, Item, ItemList } from "@/components/admin/page-parts";
import { ThemeSwatch } from "@/components/admin/themes/theme-swatch";
import { ignoreFailure, useChanges } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { Button, buttonClass } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { callApi } from "@/lib/api-client";
import type { OwnTheme } from "@/lib/own-themes";

/** What a deletion changes for whom, and what an undo brings back. */
function lossOf({ pages, showInPicker }: OwnTheme): string {
  const titles = pages.length > 3 ? `${pages.length} pages` : new Intl.ListFormat("en").format(pages.map(({ title }) => `“${title}”`));
  return [
    pages.length > 0 ? `${titles} ${pages.length === 1 ? "goes" : "go"} back to the theme every visitor has chosen.` : "No page has it.",
    showInPicker && "Visitors who chose it see the colors of the site again.",
    "You can bring it back under Admin > Changes.",
    pages.length > 0 && "But then you have to give it to these pages again.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** /admin/themes: the color sets admins have made themselves. */
export function ThemesAdmin({ themes: stored }: { themes: OwnTheme[] }) {
  const [themes, change] = useChanges(stored);
  const { editingEnabled } = useEditMode();
  const confirm = useConfirm();
  const focusAfter = useFocusAfter(themes);
  useBackFromEditor();

  const offer = (theme: OwnTheme, showInPicker: boolean) =>
    ignoreFailure(
      change(
        (list) => list.map((other) => (other.id === theme.id ? { ...other, showInPicker } : other)),
        () => callApi(`/api/custom-themes/${theme.id}`, { method: "PUT", body: { showInPicker } }),
      ),
    );

  async function remove(theme: OwnTheme, index: number) {
    if (!(await confirm({ title: `Delete the theme “${theme.name}”?`, text: lossOf(theme), action: "Delete theme", danger: true }))) return;
    focusAfter(editorLink(themes[index + 1] ?? themes[index - 1]));
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== theme.id),
        () => callApi(`/api/custom-themes/${theme.id}`, { method: "DELETE" }),
        "Deleted",
      ),
    );
  }

  return (
    <AdminPage
      title="Themes"
      intro={
        <>
          Five themes come with the site. Here you make more: for single pages, which get them under{" "}
          <Link href="/admin/pages" className="link">
            Admin &gt; Pages
          </Link>
          , or for visitors to choose at the end of every page.
        </>
      }
      action={
        editingEnabled ? (
          <Link id={editorLink()} href="/admin/themes/new" className={buttonClass("primary")}>
            New theme
          </Link>
        ) : (
          <Button variant="primary" disabled>
            New theme
          </Button>
        )
      }
    >
      <LockedNotice />
      {themes.length === 0 ? (
        <EmptyNote>There are no themes of your own yet. A new one starts from the colors of a theme you like, so you only change what you want to be different.</EmptyNote>
      ) : (
        <ItemList label="Themes">
          {themes.map((theme, index) => (
            <Item
              key={theme.id}
              title={
                <span className="flex items-center gap-4">
                  <ThemeSwatch theme={theme} />
                  <span className="min-w-0">{theme.name}</span>
                </span>
              }
              details={
                <>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={theme.showInPicker}
                    aria-label={`Visitors can choose it: “${theme.name}”`}
                    disabled={!editingEnabled}
                    onClick={() => offer(theme, !theme.showInPicker)}
                    className="switch text-sm text-foreground"
                  >
                    <span className="switch__track" aria-hidden />
                    Visitors can choose it
                  </button>
                  <UsedOn pages={theme.pages} />
                </>
              }
              actions={
                <>
                  <Link id={editorLink(theme)} href={`/admin/themes/${theme.id}`} className={buttonClass("secondary", "sm")} aria-label={`Edit “${theme.name}”`}>
                    Edit
                  </Link>
                  <Link href={`/admin/themes/new?from=${theme.id}`} className={buttonClass("secondary", "sm")} aria-label={`Copy “${theme.name}”`}>
                    Copy
                  </Link>
                  <DeleteButton label={`Delete “${theme.name}”`} disabled={!editingEnabled} onClick={() => void remove(theme, index)} />
                </>
              }
            />
          ))}
        </ItemList>
      )}
    </AdminPage>
  );
}
