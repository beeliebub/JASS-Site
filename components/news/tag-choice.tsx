"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import type { Tag } from "@/app/generated/prisma/client";
import { TagPill } from "@/components/news/tag-pill";
import { Button } from "@/components/ui/button";
import { callApi, messageOf } from "@/lib/api-client";
import { DEFAULT_TAG_COLOR } from "@/lib/tag-color";

type TagChoiceProps = {
  selected: string[];
  hint?: string;
  /** Gets the change instead of its result: making a tag takes a moment, and meanwhile others can be checked. */
  onChange: (change: (ids: string[]) => string[]) => void;
};

/** Checkboxes for all tags of the site, with room to make a new one. */
export function TagChoice({ selected, hint, onChange }: TagChoiceProps) {
  const [tags, setTags] = useState<Tag[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let wanted = true;
    callApi<Tag[]>("/api/tags").then(
      (list) => wanted && setTags(list),
      (error) => wanted && setProblem(messageOf(error)),
    );
    return () => {
      wanted = false;
    };
  }, []);

  async function create() {
    if (!name.trim() || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const tag = await callApi<Tag>("/api/tags", { method: "POST", body: { name: name.trim(), color: DEFAULT_TAG_COLOR } });
      setTags((known) => [...(known ?? []), tag].sort((a, b) => a.name.localeCompare(b.name)));
      onChange((ids) => [...ids, tag.id]);
      setName("");
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    // Enter would send the form this can be a part of.
    if (event.key !== "Enter") return;
    event.preventDefault();
    void create();
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="field__label mb-1.5">Tags</legend>
      {hint && <p className="field__note">{hint}</p>}
      {tags === null && !problem && <p className="field__note">Loading the tags…</p>}
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {tags?.map(({ id, name: tagName, color }) => (
          <label key={id} className="flex min-h-9 cursor-pointer items-center gap-2.5 pointer-coarse:min-h-11">
            <input type="checkbox" className="size-4.5 shrink-0 accent-primary" checked={selected.includes(id)} onChange={({ target: { checked } }) => onChange((ids) => (checked ? [...ids, id] : ids.filter((other) => other !== id)))} />
            <TagPill tag={{ name: tagName, color }} />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input value={name} onChange={(event) => setName(event.target.value)} onKeyDown={handleKeyDown} aria-label="Name of a new tag" placeholder="New tag" maxLength={60} className="control control--small w-40" />
        {/* Not `disabled`: the field is empty again after a press, and the focus would be gone. */}
        <Button size="sm" onClick={() => void create()} aria-disabled={!name.trim() || busy}>
          {busy ? "Adding…" : "Add tag"}
        </Button>
      </div>
      {problem && (
        <p role="alert" className="field__error">
          {problem}
        </p>
      )}
    </fieldset>
  );
}
