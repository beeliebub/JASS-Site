"use client";

import { useEffect, useEffectEvent, useRef, useState, type ElementType, type FocusEvent, type KeyboardEvent } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { useToast } from "@/components/admin/toast";
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning";
import { Button } from "@/components/ui/button";

type EditableTextProps = {
  value: string;
  /** Stores the new value. It reports its own failure; a rejection only tells this field to stay open. */
  onSave: (next: string) => Promise<unknown>;
  /** The element the text stands in, such as "h2". It stays around the field, so a heading remains a heading. */
  as?: ElementType;
  /** Use a <textarea> instead of an <input> while editing. */
  multiline?: boolean;
  /** For titles: still one line that Enter saves, but the field wraps like the title. So all of it can be read, and nothing below it moves. */
  wraps?: boolean;
  className?: string;
  placeholder?: string;
  /** What this text is, such as "page heading". Read out, and used in messages. */
  label: string;
  /** Allow saving an empty string (defaults to false — most content is required). */
  allowEmpty?: boolean;
};

type Draft = {
  text: string;
  /** What stood here when the field was opened. */
  base: string;
  /** It could not be stored, or somebody else was quicker. */
  failed?: boolean;
};

/**
 * Text that turns into a field when an admin clicks it. Leaving the field stores the text.
 *
 * What it shows always comes from `value`. That is the new text as soon as it is on its way (use-changes.ts), so
 * the field closes at once and is out of the way when somebody moves or deletes a neighbor in the next moment.
 * If storing fails it opens again with everything that was typed, and stays open until somebody decides. It takes
 * the focus only if its own button has it, because by then somebody can be writing somewhere else.
 */
export function EditableText({ value, onSave, as, multiline = false, wraps = false, className = "", placeholder, label, allowEmpty = false }: EditableTextProps) {
  const { editMode } = useEditMode();
  const { showError } = useToast();
  const Tag = (as ?? "span") as ElementType;
  const [draft, setDraft] = useState<Draft | null>(null);
  const place = useRef<HTMLElement>(null);
  /** Set where opening or closing the field takes the focus away with what was there before. */
  const keepsFocus = useRef(false);
  /** The text that was sent last. */
  const sent = useRef<Draft | null>(null);
  // A field in which nothing was typed has nothing to store, whatever stands here by now.
  const unsaved = draft !== null && draft.text !== draft.base && draft.text.trim() !== value;
  // Somebody else's text has arrived while this one was being typed.
  const theirs = unsaved && value !== draft.base ? value : null;
  useUnsavedWarning(unsaved);

  // The browser's Back button removes the field without it ever losing focus.
  const saveOnLeave = useEffectEvent(() => {
    const text = draft?.text.trim() ?? "";
    if (unsaved && theirs === null && !draft.failed && (text || allowEmpty)) void onSave(text).catch(() => undefined);
  });
  useEffect(() => () => saveOnLeave(), []);

  if (!editMode) return <Tag className={className}>{value}</Tag>;

  async function commit(replaceTheirs = false) {
    if (draft === null) return;
    const text = draft.text.trim();
    if (!unsaved) return setDraft(null);
    if (!text && !allowEmpty) {
      showError(`The ${label} can't be empty.`);
      return setDraft(null);
    }
    if (theirs !== null && !replaceTheirs) return setDraft({ ...draft, failed: true });
    const mine: Draft = { text, base: draft.base, failed: true };
    sent.current = mine;
    setDraft(null);
    try {
      await onSave(text);
    } catch {
      // What stood here before stands here again. By now a newer text can be on its way, or somebody is typing one.
      const last = sent.current;
      if (last && last !== mine) {
        last.base = mine.base;
        return;
      }
      keepsFocus.current = place.current?.contains(document.activeElement) ?? false;
      setDraft((current) => ({ ...mine, text: current?.text ?? text }));
    }
  }

  function close() {
    keepsFocus.current = true;
    setDraft(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing && (!multiline || event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      keepsFocus.current = true;
      void commit();
    }
  }

  /** The keyboard stays at this text instead of falling back to the top of the page. */
  function keepPlace(element: HTMLElement | null) {
    if (!element || !keepsFocus.current) return;
    keepsFocus.current = false;
    if (document.activeElement === document.body) element.focus();
  }

  if (draft === null) {
    return (
      <Tag ref={place} className={className}>
        <button ref={keepPlace} type="button" onClick={() => setDraft({ text: value, base: value })} className="editable">
          {value || <span className="font-normal italic">{placeholder ?? "Click to add text"}</span>}
          <span className="sr-only"> (edit {label})</span>
        </button>
      </Tag>
    );
  }

  const failed = unsaved && draft.failed;
  const save = () => {
    keepsFocus.current = true;
    void commit(true);
  };
  const field = {
    ref: keepPlace,
    value: draft.text,
    autoFocus: !draft.failed,
    // A field that is as wide as its text would otherwise be as wide as the placeholder too.
    placeholder: draft.text ? undefined : placeholder,
    "aria-label": label,
    "aria-invalid": failed || undefined,
    onBlur: (event: FocusEvent) => {
      // After a failure leaving changes nothing. The message would close with the field, and the button that
      // somebody is just pressing would slip away from under the pointer.
      if (!failed && !event.currentTarget.parentElement?.contains(event.relatedTarget)) void commit();
    },
    onFocus: ({ currentTarget }: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      // A short text is often replaced. A long one often goes on, and so does one that could not be stored.
      currentTarget.setSelectionRange(multiline || draft.failed ? draft.text.length : 0, draft.text.length);
    },
    onKeyDown: handleKeyDown,
  };
  // Same place and size as the text it replaces, so opening a field does not move its neighbors.
  const fieldClass = `editable-field ${failed ? "editable-field--failed" : ""}`;

  return (
    <Tag ref={place} className={className}>
      <span className="editable-place">
        {multiline ? (
          <textarea {...field} rows={3} onChange={(event) => setDraft({ ...draft, text: event.target.value })} className={`${fieldClass} field-sizing-content resize-y`} />
        ) : wraps ? (
          <textarea
            {...field}
            rows={1}
            onChange={(event) => setDraft({ ...draft, text: event.target.value.replaceAll("\n", " ") })}
            className={`${fieldClass} field-sizing-content resize-none`}
          />
        ) : (
          <input {...field} type="text" className={fieldClass} onChange={(event) => setDraft({ ...draft, text: event.target.value })} />
        )}
        {/* Pressing one of these must not make the field lose the focus first, because that alone would save. */}
        {failed || theirs !== null ? (
          <span onMouseDown={(event) => event.preventDefault()} className="editable-actions editable-actions--question">
            <span role="alert">{theirs === null ? "Not saved yet." : `Somebody else has changed this to: “${theirs.length > 300 ? `${theirs.slice(0, 300)}…` : theirs}”`}</span>
            <Button size="sm" onClick={save}>
              {theirs === null ? "Save again" : "Replace with mine"}
            </Button>
            <Button size="sm" onClick={close}>
              {theirs === null ? "Discard" : "Keep theirs"}
            </Button>
          </span>
        ) : (
          <span onMouseDown={(event) => event.preventDefault()} className="editable-actions">
            {/* The keyboard has Enter and Escape, and Tab leads on to the next text, not through these. */}
            <Button size="sm" variant="primary" tabIndex={-1} onClick={save}>
              Save
            </Button>
            <Button size="sm" tabIndex={-1} onClick={close}>
              Cancel
            </Button>
          </span>
        )}
      </span>
    </Tag>
  );
}
