"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { MarkdownTools } from "@/components/admin/markdown-tools";

const FORMATS: [string, string][] = [
  ["Heading", "## Heading"],
  ["Bold, italic", "**bold**, *italic*"],
  ["Command", "`/home`"],
  ["List", "- one line per item"],
  ["Steps", "1. one line per step"],
  ["Link", "[the rules](/rules)"],
  ["Link to a wiki page", "[[wiki/land-claims|claims]]"],
  ["Table", "| Command | What it does |\n| --- | --- |\n| `/home` | Brings you home |"],
];

type MarkdownInputProps = {
  value: string;
  onChange: (next: string) => void;
  /** What this text is, such as "article". */
  label: string;
  /** The longest text the site accepts. */
  max: number;
  /** The finished text, as visitors see it. */
  preview: (markdown: string) => ReactNode;
  readOnly?: boolean;
  autoFocus?: boolean;
  onKeyDown?: (event: KeyboardEvent) => void;
};

/** A field for a long text with formatting: a preview, how much still fits, and how to format. */
export function MarkdownInput({ value, onChange, label, max, preview, readOnly, autoFocus, onKeyDown }: MarkdownInputProps) {
  const [looking, setLooking] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const left = max - value.length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <div className="pick" role="group" aria-label={`Write or preview: ${label}`}>
          <button type="button" aria-pressed={!looking} onClick={() => setLooking(false)}>
            Write
          </button>
          <button type="button" aria-pressed={looking} onClick={() => setLooking(true)}>
            Preview
          </button>
        </div>
        {!looking && <MarkdownTools field={field} disabled={readOnly} />}
      </div>
      {looking ? (
        <div className="border border-border-strong p-4">{preview(value)}</div>
      ) : (
        <textarea
          ref={field}
          autoFocus={autoFocus}
          rows={12}
          value={value}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={label}
          aria-invalid={left < 0 || undefined}
          // Never so high that the tools above it and the buttons below it don't fit on the screen as well.
          className="control field-sizing-content max-h-[max(15rem,100dvh-20rem)] min-h-60 resize-y font-mono text-base leading-relaxed"
        />
      )}
      {left < max * 0.1 && (
        <p role="status" className={left < 0 ? "field__error" : "field__note"}>
          {left < 0 ? `${(-left).toLocaleString("en")} characters too long` : `${left.toLocaleString("en")} characters left`}
        </p>
      )}
      <details className="text-sm">
        <summary className="w-fit cursor-pointer font-medium">How to format the text</summary>
        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
          {FORMATS.map(([name, source]) => (
            <div key={name} className="contents">
              <dt>{name}</dt>
              <dd className="font-mono break-words whitespace-pre-wrap">{source}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
