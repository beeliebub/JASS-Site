import type { ReactNode } from "react";
import { diffTexts, shortenUnchanged, type DiffPart } from "@/lib/text-diff";

const PART_CLASS: Record<DiffPart["kind"], string> = {
  same: "",
  removed: "bg-danger/20 line-through decoration-danger",
  added: "bg-online/25 underline decoration-online",
};

/**
 * Words that have changed one after the other are one change: first all the old ones, then all the new ones. The spaces
 * between them are the same in both, but one by one they would be read as a jumble of the two.
 */
function joinNeighbors(parts: DiffPart[]): DiffPart[] {
  const joined: DiffPart[] = [];
  let [removed, added] = ["", ""];
  const finish = () => {
    if (removed) joined.push({ kind: "removed", text: removed });
    if (removed && added && !/\s$/.test(removed)) joined.push({ kind: "same", text: " " });
    if (added) joined.push({ kind: "added", text: added });
    [removed, added] = ["", ""];
  };
  parts.forEach(({ kind, text }, index) => {
    if (kind === "removed") removed += text;
    else if (kind === "added") added += text;
    else if (/^[^\S\n]+$/.test(text) && removed + added && index < parts.length - 1) [removed, added] = [removed + text, added + text];
    else {
      finish();
      joined.push({ kind, text });
    }
  });
  finish();
  return joined;
}

const isLong = (text: string) => text.length > 1200 || text.split("\n").length > 16;

/** A long text scrolls in a frame of its own, which takes the focus because the keyboard can't scroll it otherwise. */
function TextFrame({ label, long, children }: { label: string; long: boolean; children: ReactNode }) {
  const text = "text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]";
  if (!long) return <div className={text}>{children}</div>;
  return (
    <div role="group" aria-label={label} tabIndex={0} className={`${text} max-h-96 overflow-auto border border-border-strong p-3`}>
      {children}
    </div>
  );
}

export function PlainText({ label, text }: { label: string; text: string }) {
  return (
    <TextFrame label={label} long={isLong(text)}>
      {text}
    </TextFrame>
  );
}

/** Two versions of a text in one: what went is struck out, what came is marked. */
export function TextComparison({ label = "Both versions", before, after }: { label?: string; before: string; after: string }) {
  const parts = shortenUnchanged(joinNeighbors(diffTexts(before, after)));
  // A new paragraph begins with an empty line, which at the very top would only be a gap.
  if (parts.length > 0) parts[0] = { ...parts[0], text: parts[0].text.trimStart() };
  return (
    <TextFrame label={label} long={isLong(parts.map(({ text }) => text).join(""))}>
      {parts.map((part, index) => {
        // <del> and <ins> say what happened to those who don't see the colors.
        const Tag = part.kind === "removed" ? "del" : part.kind === "added" ? "ins" : "span";
        return (
          <Tag key={index} className={PART_CLASS[part.kind]}>
            {part.text}
          </Tag>
        );
      })}
    </TextFrame>
  );
}
