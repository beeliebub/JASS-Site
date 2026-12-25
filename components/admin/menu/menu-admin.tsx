"use client";

import { useState, type ReactNode } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { ItemsBelow } from "@/components/admin/items-below";
import { RowControls } from "@/components/admin/list-controls";
import { LockedNotice } from "@/components/admin/locked-notice";
import { EntryDialog, type EntryChanges, type MenuEntry, type MenuPage } from "@/components/admin/menu/entry-dialog";
import { AdminPage, EmptyNote, Item, ItemList } from "@/components/admin/page-parts";
import { ignoreFailure, useChanges, useSend } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { callApi, saveFields } from "@/lib/api-client";
import { moveInList } from "@/lib/move-in-list";

/** The button that changes an entry, for the focus to come back to. */
const editButton = (id: string) => `edit-entry-${id}`;

/** Why visitors see less than what stands in this list. */
function noteFor({ hidden, children }: MenuEntry): string | null {
  if (!hidden) return null;
  return children?.some((entry) => !entry.hidden) ? "Its page is hidden, so visitors only see it as a heading" : "Its page is hidden, so visitors don’t see this entry";
}

/** Applies a change to the list an entry stands in: the row at the top, or the entries below one of its own. */
const inListOf = (parentId: string | null, edit: (list: MenuEntry[]) => MenuEntry[]) => (menu: MenuEntry[]) =>
  parentId === null ? edit(menu) : menu.map((top) => (top.id === parentId ? { ...top, children: edit(top.children ?? []) } : top));

export function MenuAdmin({ menu: storedMenu, pages }: { menu: MenuEntry[]; pages: MenuPage[] }) {
  const confirm = useConfirm();
  const send = useSend();
  const [menu, change] = useChanges(storedMenu);
  const { editingEnabled } = useEditMode();
  /** The entry whose window is open, or "new". */
  const [editing, setEditing] = useState<MenuEntry | "new" | null>(null);
  const focusAfter = useFocusAfter(menu);
  const changed = editing === "new" ? null : editing;

  const move = ({ id, parentId }: MenuEntry, direction: "up" | "down") =>
    ignoreFailure(change(inListOf(parentId, (list) => moveInList(list, id, direction)), () => callApi(`/api/nav-items/${id}`, { method: "PUT", body: { move: direction } })));

  async function save(changes: EntryChanges) {
    if (!changed) return send(callApi("/api/nav-items", { method: "POST", body: changes }));
    await send(saveFields(`/api/nav-items/${changed.id}`, changes, changed));
    // In another place it is another row.
    focusAfter(editButton(changed.id));
  }

  async function remove(entry: MenuEntry, siblings: MenuEntry[]) {
    const below = entry.children?.map(({ label }) => `“${label}”`).join(", ");
    const text = `${below ? `What stands below it goes with it: ${below}. ` : ""}The pages themselves stay. You can bring it back under Admin > Changes.`;
    if (!(await confirm({ title: `Delete “${entry.label}” from the menu?`, text, action: "Delete", danger: true }))) return;
    const index = siblings.indexOf(entry);
    const neighbor = siblings[index + 1] ?? siblings[index - 1] ?? menu.find(({ id }) => id === entry.parentId);
    focusAfter(neighbor && editButton(neighbor.id));
    ignoreFailure(change(inListOf(entry.parentId, (list) => list.filter(({ id }) => id !== entry.id)), () => callApi(`/api/nav-items/${entry.id}`, { method: "DELETE" }), "Deleted"));
  }

  const rows = (entries: MenuEntry[]): ReactNode =>
    entries.map((entry, index) => {
      const note = noteFor(entry);
      return (
        <Item
          key={entry.id}
          title={entry.label}
          details={
            <>
              <span>
                Leads {entry.leadsTo === "/" ? "to the front page" : entry.leadsTo ? "to " : "nowhere"}
                {entry.leadsTo !== "/" && <span className="font-mono">{entry.leadsTo}</span>}
              </span>
              {note && <span className="font-semibold text-foreground">{note}</span>}
            </>
          }
          actions={
            <>
              <Button id={editButton(entry.id)} size="sm" disabled={!editingEnabled} onClick={() => setEditing(entry)} aria-label={`Edit “${entry.label}”`}>
                Edit
              </Button>
              <RowControls name={entry.label} index={index} count={entries.length} disabled={!editingEnabled} onMove={(direction) => move(entry, direction)} onDelete={() => void remove(entry, entries)} />
            </>
          }
        >
          {entry.children?.length ? <ItemsBelow label={`Entries below “${entry.label}”`}>{rows(entry.children)}</ItemsBelow> : null}
        </Item>
      );
    });

  return (
    <AdminPage
      title="Menu"
      intro="The menu stands at the top of every page, in this order. An entry can have others below it. Changes show at once in the menu above."
      action={
        <Button variant="primary" disabled={!editingEnabled} onClick={() => setEditing("new")}>
          Add entry
        </Button>
      }
    >
      <LockedNotice />
      {menu.length > 0 ? <ItemList label="Menu entries">{rows(menu)}</ItemList> : <EmptyNote>The menu is empty. Add an entry for each page that visitors should find from everywhere.</EmptyNote>}
      {editing && (
        <EntryDialog
          entry={changed}
          pages={pages}
          parents={changed?.children?.length ? null : menu.filter(({ id }) => id !== changed?.id)}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </AdminPage>
  );
}
