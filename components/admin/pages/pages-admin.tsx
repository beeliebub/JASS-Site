"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { ItemsBelow } from "@/components/admin/items-below";
import { LockedNotice } from "@/components/admin/locked-notice";
import { byParent, type ManagedPage } from "@/components/admin/pages/managed-page";
import { NewPage } from "@/components/admin/pages/new-page";
import { PageRow, settingsButton } from "@/components/admin/pages/page-row";
import { PageSettings, type OwnTheme, type PageChanges } from "@/components/admin/pages/page-settings";
import { AdminPage, AdminSection, EmptyNote, ItemList } from "@/components/admin/page-parts";
import { ignoreFailure, useChanges, useSend } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { callApi, saveFields } from "@/lib/api-client";
import { pagePath } from "@/lib/routes";
import { THEMES } from "@/lib/themes";

/** With fewer pages than this, looking is quicker than typing. */
const SEARCH_FROM = 15;

/** What a deletion takes along and what it leaves. */
function lossOf({ slug, redirectUrl, menuEntries }: ManagedPage, hasPagesBelow: boolean): string {
  return [
    redirectUrl ? `Whoever opens ${pagePath(slug)} then gets “Page not found”.` : "Everything on it goes with it.",
    menuEntries > 0 && (menuEntries === 1 ? "So does its entry in the menu." : `So do its ${menuEntries} entries in the menu.`),
    hasPagesBelow && "The pages below it stay where they are.",
    "You can bring it back under Admin > Changes.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** /admin/pages. `opened` is the page somebody came from to change its settings, and goes back to afterwards. */
export function PagesAdmin({ pages: storedPages, ownThemes, opened }: { pages: ManagedPage[]; ownThemes: OwnTheme[]; opened?: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const send = useSend();
  const [pages, change] = useChanges(storedPages);
  const [creating, setCreating] = useState(false);
  const [settingsFor, setSettingsFor] = useState(() => storedPages.find(({ id }) => id === opened) ?? null);
  /** With what has been changed since: it may have a new address by now. */
  const cameFrom = useRef(settingsFor);
  const [search, setSearch] = useState("");
  const { editingEnabled } = useEditMode();
  const focusAfter = useFocusAfter(pages);

  const shown = byParent(pages.filter(({ redirectUrl }) => !redirectUrl));
  const forwarding = pages.filter(({ redirectUrl }) => redirectUrl);
  const words = search.trim().toLowerCase();
  const found = words ? pages.filter(({ title, slug }) => title.toLowerCase().includes(words) || pagePath(slug).includes(words)).sort((a, b) => a.title.localeCompare(b.title)) : null;
  const withPagesBelow = (address: string): ManagedPage[] => (shown.get(address) ?? []).flatMap((page) => [page, ...withPagesBelow(page.slug)]);

  const publish = ({ id }: ManagedPage, published: boolean) =>
    ignoreFailure(
      change(
        (list) => list.map((page) => (page.id === id ? { ...page, published } : page)),
        () => callApi(`/api/pages/${id}`, { method: "PUT", body: { published } }),
        published ? "Published. Everybody can see it now." : "Hidden. Only admins can see it now.",
      ),
    );

  async function saveSettings(page: ManagedPage, changes: PageChanges) {
    await send(saveFields(`/api/pages/${page.id}`, changes, page));
    // With a new address its row may stand somewhere else.
    focusAfter(settingsButton(page.id));
    if (cameFrom.current) cameFrom.current = { ...cameFrom.current, ...changes };
  }

  function closeSettings() {
    const page = cameFrom.current;
    // One that forwards its visitors now can't be gone back to.
    if (page && !page.redirectUrl) return router.replace(pagePath(page.slug));
    cameFrom.current = null;
    setSettingsFor(null);
  }

  async function remove(page: ManagedPage) {
    if (!(await confirm({ title: `Delete “${page.title}”?`, text: lossOf(page, shown.has(page.slug)), action: "Delete", danger: true }))) return;
    const rows = [...withPagesBelow(""), ...forwarding];
    const index = rows.findIndex(({ id }) => id === page.id);
    const neighbor = rows[index + 1] ?? rows[index - 1];
    focusAfter(neighbor && settingsButton(neighbor.id));
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== page.id),
        () => callApi(`/api/pages/${page.id}`, { method: "DELETE" }),
        "Deleted",
      ),
    );
  }

  const themeOf = ({ theme, customThemeId }: ManagedPage) => ownThemes.find(({ id }) => id === customThemeId)?.name ?? THEMES[theme as keyof typeof THEMES]?.label;

  const row = (page: ManagedPage, below?: ReactNode) => (
    <PageRow key={page.id} page={page} theme={themeOf(page)} locked={!editingEnabled} onSettings={() => setSettingsFor(page)} onPublish={(published) => publish(page, published)} onDelete={() => void remove(page)}>
      {below}
    </PageRow>
  );
  const rowsBelow = (address: string): ReactNode =>
    shown.get(address)?.map((page) =>
      row(
        page,
        shown.has(page.slug) && <ItemsBelow label={`Pages below “${page.title}”`}>{rowsBelow(page.slug)}</ItemsBelow>,
      ),
    );

  return (
    <AdminPage
      title="Pages"
      intro="What stands on a page is changed on the page itself: open it and switch on “Edit”. Here you add pages, hide them, and set their address and their theme."
      action={
        <Button variant="primary" disabled={!editingEnabled} onClick={() => setCreating(true)}>
          New page
        </Button>
      }
    >
      <LockedNotice />
      <div className="flex flex-col gap-6">
        {pages.length >= SEARCH_FROM && (
          <div className="max-w-sm">
            <TextField label="Find a page" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="A word from its name or address" />
          </div>
        )}
        {found?.length === 0 ? <EmptyNote>No page has “{search.trim()}” in its name or address.</EmptyNote> : <ItemList label="Pages">{found ? found.map((page) => row(page)) : rowsBelow("")}</ItemList>}
      </div>
      {!found && forwarding.length > 0 && (
        <AdminSection wide title="Addresses that lead elsewhere" text="When a page gets a new address, its old one stays here and leads visitors to the new one. Delete it when nobody uses it anymore.">
          <ItemList label="Addresses that lead elsewhere">{forwarding.map((page) => row(page))}</ItemList>
        </AdminSection>
      )}
      {creating && <NewPage onClose={() => setCreating(false)} />}
      {settingsFor && <PageSettings page={settingsFor} ownThemes={ownThemes} onSave={(changes) => saveSettings(settingsFor, changes)} onClose={closeSettings} />}
    </AdminPage>
  );
}
