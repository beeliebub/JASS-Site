"use client";

import { useState } from "react";
import { FieldsWhen } from "@/components/admin/fields-when";
import { HeaderFields, headerContentFrom } from "@/components/admin/pages/header-fields";
import { BAD_ADDRESS, tidyAddress, type ManagedPage } from "@/components/admin/pages/managed-page";
import { CheckField, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { ApiError } from "@/lib/api-client";
import { isPageSlug } from "@/lib/page-slug";
import { pagePath } from "@/lib/routes";
import { THEME_IDS, THEMES } from "@/lib/themes";

export type OwnTheme = { id: string; name: string };
export type PageChanges = Partial<ManagedPage>;

const MAX_DESCRIPTION = 300;
/** Marks one of the admins' own themes in the list of choices. */
const OWN = "own:";

function addressHint({ slug: stored, published }: ManagedPage, slug: string): string {
  if (slug !== stored) return published ? `From now on ${pagePath(slug)}. Whoever opens ${pagePath(stored)} is sent there.` : `From now on ${pagePath(slug)}.`;
  return published ? "If you change it, the old address leads visitors to the new one." : "The end of the link. With “wiki/” in front, the page belongs to the wiki.";
}

/** Everything about a page that doesn't stand on it. `onSave` gets only what is different, so that it can't undo what somebody else has changed meanwhile. */
export function PageSettings({ page, ownThemes, onSave, onClose }: { page: ManagedPage; ownThemes: OwnTheme[]; onSave: (changes: PageChanges) => Promise<unknown>; onClose: () => void }) {
  const [address, setAddress] = useState(page.slug);
  const [description, setDescription] = useState(page.metaDescription ?? "");
  const [forwards, setForwards] = useState(page.redirectUrl !== null);
  const slug = tidyAddress(address);

  async function save(fields: FormData) {
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    if (!text("title")) throw new ApiError("Give the page a title.");
    if (!isPageSlug(slug)) throw new ApiError(BAD_ADDRESS);

    const theme = text("theme");
    const own = theme.startsWith(OWN);
    const next: PageChanges = {
      title: text("title"),
      slug,
      redirectUrl: forwards ? text("target") : null,
      ...(!forwards && { metaDescription: description.trim() || null }),
      ...(fields.has("theme") && { theme: own ? null : theme || null, customThemeId: own ? theme.slice(OWN.length) : null }),
      ...(fields.has("header") && { headerContent: headerContentFrom(fields) }),
    };
    const changes = Object.entries(next).filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(page[name as keyof ManagedPage]));
    if (changes.length > 0) await onSave(Object.fromEntries(changes));
  }

  return (
    <FormDialog title={`Settings of “${page.title}”`} action="Save" onSave={save} onClose={onClose}>
      <TextField label="Title" name="title" required maxLength={200} defaultValue={page.title} hint="For the browser tab, search results and lists. It is also the heading, unless the page has one of its own." />
      {!page.protected && (
        <>
          <TextField label="Address" required value={address} onChange={(event) => setAddress(event.target.value)} autoCapitalize="none" spellCheck={false} hint={addressHint(page, slug)} />
          <CheckField label="Forward visitors to another address" checked={forwards} onChange={(event) => setForwards(event.target.checked)} hint={forwards ? "Nobody gets to see the page itself, so there is nothing else to set." : undefined} />
          <FieldsWhen when={forwards} label="Forwarding">
            <TextField label="Address it leads to" name="target" required maxLength={2000} defaultValue={page.redirectUrl ?? ""} autoCapitalize="none" spellCheck={false} placeholder="https://" hint="Starts with https://, or with / for a page of this site." />
          </FieldsWhen>
        </>
      )}
      <FieldsWhen when={!forwards} label="How the page is shown">
        <TextAreaField
          label="Description for search results and shared links"
          rows={3}
          maxLength={MAX_DESCRIPTION}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          hint={`One or two sentences about this page. ${MAX_DESCRIPTION - description.length} characters left.`}
        />
        {/* The resource pack has a page of its own making, which knows neither themes nor a header text. */}
        {page.slug !== "resource" && (
          <>
            <SelectField label="Theme" name="theme" defaultValue={page.customThemeId ? OWN + page.customThemeId : (page.theme ?? "")} hint="With a theme of its own, the page looks the same to everybody.">
              <option value="">The visitor’s own choice</option>
              <optgroup label="Built-in themes">
                {THEME_IDS.map((id) => (
                  <option key={id} value={id}>
                    {THEMES[id].label}
                  </option>
                ))}
              </optgroup>
              {ownThemes.length > 0 && (
                <optgroup label="Your own themes">
                  {ownThemes.map(({ id, name }) => (
                    <option key={id} value={OWN + id}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              )}
            </SelectField>
            <HeaderFields content={page.headerContent} />
          </>
        )}
      </FieldsWhen>
    </FormDialog>
  );
}
