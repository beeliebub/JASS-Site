"use client";

import { useId, useState, type ChangeEvent, type RefObject } from "react";
import { useToast } from "@/components/admin/toast";
import { Button, buttonClass } from "@/components/ui/button";
import { messageOf } from "@/lib/api-client";
import { IMAGE_TYPES, uploadImage } from "@/lib/upload-image";

/** Scrolls the field to the end of what is marked in it. Browsers do that only for what somebody types. */
function showMarked(field: HTMLTextAreaElement) {
  const upToThere = field.cloneNode() as HTMLTextAreaElement;
  upToThere.value = field.value.slice(0, field.selectionEnd);
  upToThere.style.cssText = `position: absolute; visibility: hidden; width: ${field.offsetWidth}px; min-height: 0; height: 0`;
  field.after(upToThere);
  const end = upToThere.scrollHeight;
  upToThere.remove();
  const isVisible = end > field.scrollTop + 40 && end < field.scrollTop + field.clientHeight;
  if (!isVisible) field.scrollTop = end - field.clientHeight / 2;
}

/** Puts `text` in the place of what stands between `start` and `end`, as if somebody typed it, so that Ctrl+Z takes it back. Marks a part of it afterwards. */
function type(field: HTMLTextAreaElement, start: number, end: number, text: string, mark?: { from: number; length: number }) {
  field.focus();
  field.setSelectionRange(start, end);
  if (!document.execCommand("insertText", false, text)) {
    field.setRangeText(text, start, end, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (mark) field.setSelectionRange(start + mark.from, start + mark.from + mark.length);
  showMarked(field);
}

/** Sets signs around the marked words. Without any, `sample` stands there, marked, to be typed over. */
function wrap(field: HTMLTextAreaElement, before: string, after: string, sample: string) {
  const { selectionStart: start, selectionEnd: end, value } = field;
  const words = value.slice(start, end) || sample;
  type(field, start, end, before + words + after, { from: before.length, length: words.length });
}

/** Sets a sign before every marked line, or before the one with the cursor. Pressed again, it takes the signs away. */
function startLines(field: HTMLTextAreaElement, sign: string) {
  const { selectionStart, selectionEnd: end, value } = field;
  const start = value.lastIndexOf("\n", selectionStart - 1) + 1;
  const lines = value.slice(start, end).split("\n");
  const has = lines.every((line) => line.startsWith(sign));
  type(field, start, end, lines.map((line) => (has ? line.slice(sign.length) : sign + line)).join("\n"));
}

/** For what needs a paragraph of its own: it goes below the line with the cursor. */
function addParagraph(field: HTMLTextAreaElement, text: string, mark: { from: number; length: number }) {
  const { selectionEnd, value } = field;
  const lineEnd = value.indexOf("\n", selectionEnd);
  const at = lineEnd < 0 ? value.length : lineEnd;
  const before = value.slice(0, at);
  const gap = before.replace(/\n$/, "").length === 0 || /\n\n$/.test(before) ? "" : "\n\n";
  type(field, at, at, `${gap}${text}\n`, { from: gap.length + mark.from, length: mark.length });
}

const TABLE = "| Command | What it does |\n| --- | --- |\n| `/home` | Brings you home |";

/** What is a nuisance to type, above all on a phone: the signs for a heading, bold type, a link, a list and a table, and a picture. */
export function MarkdownTools({ field, disabled }: { field: RefObject<HTMLTextAreaElement | null>; disabled?: boolean }) {
  const { showError } = useToast();
  const input = useId();
  const [uploading, setUploading] = useState(false);
  /** A picture has just been put in, and its description is marked. */
  const [describing, setDescribing] = useState(false);
  const use = (edit: (field: HTMLTextAreaElement) => void) => () => field.current && edit(field.current);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    setDescribing(false);
    try {
      const src = await uploadImage(file);
      if (!field.current) throw new Error("The picture is stored, but the text was closed before it could be put in. You find it under Admin > Pictures.");
      // Marked, because only the person who chose the picture knows what it shows.
      const description = file.name.replace(/\.[^.]*$/, "").replace(/[-_[\]]+/g, " ").trim() || "Picture";
      addParagraph(field.current, `![${description}](${src})`, { from: 2, length: description.length });
      setDescribing(true);
      // Whatever is written next, by hand or by another tool, ends the marking that the note speaks of.
      field.current.addEventListener("input", () => setDescribing(false), { once: true });
    } catch (error) {
      showError(messageOf(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div role="group" aria-label="Insert" className="flex flex-wrap gap-1">
      <Button size="sm" disabled={disabled} onClick={use((text) => startLines(text, "## "))}>
        Heading
      </Button>
      <Button size="sm" disabled={disabled} onClick={use((text) => wrap(text, "**", "**", "bold"))}>
        Bold
      </Button>
      <Button size="sm" disabled={disabled} onClick={use((text) => wrap(text, "[", "](/rules)", "the rules"))}>
        Link
      </Button>
      <Button size="sm" disabled={disabled} onClick={use((text) => startLines(text, "- "))}>
        List
      </Button>
      <Button size="sm" disabled={disabled} onClick={use((text) => addParagraph(text, TABLE, { from: 2, length: "Command".length }))}>
        Table
      </Button>
      <label htmlFor={input} className={`${buttonClass("secondary", "sm")} has-focus-visible:outline-3 has-focus-visible:outline-offset-3`}>
        {uploading ? "Uploading…" : "Picture"}
        <input id={input} type="file" accept={IMAGE_TYPES.join(",")} disabled={disabled} aria-disabled={uploading} onClick={(event) => uploading && event.preventDefault()} onChange={(event) => void upload(event)} aria-label="Upload a picture into the text" className="sr-only" />
      </label>
      <p role="status" className={describing ? "field__note basis-full" : "sr-only"}>
        {describing && "The marked words say what the picture shows, for people who can’t see it. Type over them."}
      </p>
    </div>
  );
}
