"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { BAD_ADDRESS, tidyAddress } from "@/components/admin/pages/managed-page";
import { RadioField } from "@/components/admin/radio-field";
import { TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { addressFromTitle } from "@/lib/address-from-title";
import { ApiError, callApi } from "@/lib/api-client";
import { isPageSlug } from "@/lib/page-slug";
import { pagePath } from "@/lib/routes";

const PLACES = {
  wiki: { name: "In the wiki", text: "Starts with an empty article to write in.", start: "wiki/", firstBlock: "wikiArticle" },
  own: { name: "On its own", text: "Starts with a heading. What stands below it is up to you.", start: "", firstBlock: "pageHeader" },
} as const;

/** Asks for the three things a page can't do without, then opens it to be written. */
export function NewPage({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { editMode, toggle } = useEditMode();
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState<keyof typeof PLACES>("wiki");
  /** Null as long as the address follows the title. */
  const [address, setAddress] = useState<string | null>(null);
  const { start, firstBlock } = PLACES[place];
  const typed = address ?? start + addressFromTitle(title);
  const slug = tidyAddress(typed);

  async function create() {
    if (!title.trim()) throw new ApiError("Give the page a title.");
    if (!isPageSlug(slug)) throw new ApiError(BAD_ADDRESS);
    await callApi("/api/pages", { method: "POST", body: { title: title.trim(), slug, firstBlock } });
    if (!editMode) toggle();
    router.push(pagePath(slug));
  }

  return (
    <FormDialog title="New page" action="Create page" onSave={create} onClose={onClose}>
      <TextField label="Title" required autoFocus maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
      <RadioField label="Where does it belong?" value={place} choices={PLACES} onChange={setPlace} />
      <TextField
        label="Address"
        required
        value={typed}
        onChange={(event) => setAddress(event.target.value)}
        autoCapitalize="none"
        spellCheck={false}
        hint={title.trim() || address ? `Visitors will find it at ${pagePath(slug)}.` : "Follows the title. You can change it."}
      />
      <p>The page opens right away, for you to fill. Visitors see it once you publish it.</p>
    </FormDialog>
  );
}
