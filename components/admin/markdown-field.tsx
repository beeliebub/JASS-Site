"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { MarkdownInput } from "@/components/admin/markdown-input";
import { TextComparison } from "@/components/admin/text-comparison";
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";

type Draft = {
  text: string;
  /** What was stored when the editor was opened. */
  base: string;
};

/** What was typed and not saved survives the Back button, a reload and a crash, in this browser tab only. */
const drafts = {
  key: (id: string) => `jass.draft.${id}`,
  read(id: string): Draft | null {
    try {
      const draft = JSON.parse(sessionStorage.getItem(drafts.key(id)) ?? "null") as Partial<Draft> | null;
      return typeof draft?.text === "string" && typeof draft.base === "string" ? { text: draft.text, base: draft.base } : null;
    } catch {
      return null;
    }
  },
  write(id: string, draft: Draft | null) {
    try {
      if (draft) sessionStorage.setItem(drafts.key(id), JSON.stringify(draft));
      else sessionStorage.removeItem(drafts.key(id));
    } catch {
      // No storage in this browser. The warning before closing the page still works.
    }
  },
};

// Defined out here, so that React calls it only when the editor opens. All of it fits on the screen: the tools, the text and Save.
const bringIntoView = (editor: HTMLElement | null) => editor?.scrollIntoView({ block: "start" });

type MarkdownFieldProps = {
  /** Unique for this text, so that its draft can be found again. */
  id: string;
  value: string;
  /** Stores the new text. It reports its own failure; a rejection only tells the editor to stay open. */
  onSave: (next: string) => Promise<unknown>;
  /** What this text is, such as "article". */
  label: string;
  /** The longest text the site accepts. */
  max: number;
  /** The finished text, as visitors see it. */
  preview: (markdown: string) => ReactNode;
};

/** A long text with its editor. Unlike the short fields it is stored only when somebody presses Save. */
export function MarkdownField({ id, value, onSave, label, max, preview }: MarkdownFieldProps) {
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Draft | null>(() => drafts.read(id));
  const [saving, setSaving] = useState(false);
  /** The button that opened the editor gets the focus back when it closes. */
  const [closed, setClosed] = useState(false);
  const unsaved = draft !== null && draft.text !== value;
  // Somebody else has saved this text since the editor was opened.
  const changedMeanwhile = unsaved && value !== draft.base;
  const tooLong = draft !== null && draft.text.length > max;
  useUnsavedWarning(unsaved);

  function keep(next: Draft | null) {
    setDraft(next);
    setClosed(!next);
    drafts.write(id, next && next.text !== next.base ? next : null);
  }

  async function save() {
    if (draft === null || saving || tooLong) return;
    if (!unsaved) return keep(null);
    if (changedMeanwhile && !(await confirm({ title: "Replace the other version?", text: "Somebody else has changed this text since you opened it. Saving yours replaces theirs. Both stay in the list of changes.", action: "Save mine" }))) return;
    setSaving(true);
    try {
      await onSave(draft.text);
      keep(null);
    } catch {
      // The message is on screen, and the editor stays open with everything that was typed.
    } finally {
      setSaving(false);
    }
  }

  async function cancel() {
    if (saving) return;
    if (unsaved && !(await confirm({ title: "Discard your changes?", text: "What you typed has not been saved.", action: "Discard", danger: true }))) return;
    keep(null);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      void cancel();
    } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void save();
    }
  }

  if (draft === null) {
    return (
      <div>
        <Button size="sm" autoFocus={closed} onClick={() => setDraft({ text: value, base: value })} className="mb-4">
          Edit {label}
        </Button>
        {value.trim() ? preview(value) : <p className="text-muted italic">Nothing written yet.</p>}
      </div>
    );
  }

  return (
    <div ref={bringIntoView} className="flex flex-col gap-3">
      {changedMeanwhile && (
        <div role="alert" className="notice tone-danger text-sm">
          <p>Somebody else has changed this text since you opened it. This is what they changed:</p>
          <TextComparison before={draft.base} after={value} />
        </div>
      )}
      <MarkdownInput autoFocus value={draft.text} onChange={(text) => keep({ ...draft, text })} label={label} max={max} preview={preview} readOnly={saving} onKeyDown={handleKeyDown} />
      <div className="save-row">
        {/* While it is saving they keep the focus: `disabled` would take it away. */}
        <Button variant="primary" onClick={() => void save()} disabled={tooLong} aria-disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button onClick={() => void cancel()} aria-disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
