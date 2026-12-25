"use client";

import { useState } from "react";
import { FieldsWhen } from "@/components/admin/fields-when";
import { RadioField } from "@/components/admin/radio-field";
import { SelectField, TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { ApiError } from "@/lib/api-client";
import { pagePath } from "@/lib/routes";

export type MenuPage = { id: string; slug: string; title: string; published: boolean };

export type MenuEntry = {
  id: string;
  label: string;
  /** Exactly one of the two is set: an address, or a page of this site, whatever its address may be by then. */
  href: string | null;
  pageId: string | null;
  /** The address behind both of them. */
  leadsTo: string | null;
  /** Its page can't be opened by visitors. */
  hidden: boolean;
  /** The entry it stands below. */
  parentId: string | null;
  /** The entries below it. There is one level of them. */
  children?: MenuEntry[];
};

export type EntryChanges = Partial<Pick<MenuEntry, "label" | "href" | "pageId" | "parentId">>;

const TARGETS = { page: { name: "A page of this site" }, address: { name: "Another address" } };

type EntryDialogProps = {
  /** Null to add one. */
  entry: MenuEntry | null;
  pages: MenuPage[];
  /** What it can stand below. Null for an entry that has others below itself. */
  parents: Pick<MenuEntry, "id" | "label">[] | null;
  onSave: (changes: EntryChanges) => Promise<unknown>;
  onClose: () => void;
};

/** The window for a new menu entry, or to change one. */
export function EntryDialog({ entry, pages, parents, onSave, onClose }: EntryDialogProps) {
  const [target, setTarget] = useState<keyof typeof TARGETS>(entry?.href ? "address" : "page");
  const [pageId, setPageId] = useState(entry?.pageId ?? "");
  /** Null as long as the name follows the title of the page. */
  const [name, setName] = useState(entry?.label ?? null);
  const label = name ?? (target === "page" ? (pages.find(({ id }) => id === pageId)?.title ?? "") : "");

  async function save(fields: FormData) {
    const text = (field: string) => String(fields.get(field) ?? "").trim();
    if (!label.trim()) throw new ApiError("Give the entry a name.");
    const destination = target === "page" ? { href: null, pageId } : { href: text("address"), pageId: null };
    const next = { label: label.trim(), ...destination, parentId: text("parent") || null };
    if (!entry) return onSave(next);

    // Only what is different, so that it can't undo what somebody else has changed meanwhile.
    const changes: EntryChanges = {
      ...(next.label !== entry.label && { label: next.label }),
      ...((next.href !== entry.href || next.pageId !== entry.pageId) && destination),
      ...(next.parentId !== entry.parentId && { parentId: next.parentId }),
    };
    if (Object.keys(changes).length > 0) await onSave(changes);
  }

  return (
    <FormDialog title={entry ? `Edit “${entry.label}”` : "New menu entry"} action={entry ? "Save" : "Add entry"} onSave={save} onClose={onClose}>
      <RadioField label="Where does it lead?" value={target} choices={TARGETS} onChange={setTarget} />
      <FieldsWhen when={target === "page"} label={TARGETS.page.name}>
        <SelectField label="Page" required value={pageId} onChange={(event) => setPageId(event.target.value)}>
          <option value="" disabled>
            Choose a page
          </option>
          {pages.map(({ id, slug, title, published }) => (
            <option key={id} value={id}>
              {title} ({pagePath(slug)}){published ? "" : ", hidden"}
            </option>
          ))}
        </SelectField>
      </FieldsWhen>
      <FieldsWhen when={target === "address"} label={TARGETS.address.name}>
        <TextField label="Address" name="address" required maxLength={2000} defaultValue={entry?.href ?? ""} placeholder="https://" autoCapitalize="none" spellCheck={false} hint="Starts with https://, or with / for a page of this site." />
      </FieldsWhen>
      <TextField label="Name in the menu" required maxLength={80} value={label} onChange={(event) => setName(event.target.value)} />
      {parents === null && <p className="field__note">Other entries stand below this one, so it stays in the row at the top.</p>}
      {parents !== null && parents.length > 0 && (
        <SelectField label="Place" name="parent" defaultValue={entry?.parentId ?? ""} hint={`${entry ? "In a new place it goes to the end." : "It goes to the end."} The arrows in the list move it from there.`}>
          <option value="">In the row at the top</option>
          {parents.map(({ id, label: parent }) => (
            <option key={id} value={id}>
              Below “{parent}”
            </option>
          ))}
        </SelectField>
      )}
    </FormDialog>
  );
}
