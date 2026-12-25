import { useRef } from "react";
import type { OwnBlockBody } from "@/components/admin/own-blocks/draft";
import { KINDS } from "@/components/admin/own-blocks/kinds";
import { MOST_HTML, stoppedIn } from "@/components/admin/own-blocks/problems";
import { firstHtml, snippetOf } from "@/components/admin/own-blocks/snippets";
import { Notice } from "@/components/admin/page-parts";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { choiceOptions } from "@/lib/block-field-defaults";

type HtmlEditorProps = {
  html: string;
  onChange: (html: string) => void;
  /** Those that have a name already. */
  fields: OwnBlockBody["fields"];
  /** What is wrong with the HTML, checked a moment after the last key. */
  problems: string[];
  /** The HTML these were found in. */
  checked: string;
};

/** HTML of one's own: the text, the placeholders there are, and what is wrong with it. */
export function HtmlEditor({ html, onChange, fields, problems, checked }: HtmlEditorProps) {
  const box = useRef<HTMLDivElement>(null);
  const stopped = stoppedIn(checked);
  const untouched = !html.trim();

  function insert(field: OwnBlockBody["fields"][number]) {
    const area = box.current?.querySelector("textarea");
    if (!area) return;
    const before = area.value.slice(0, area.selectionStart);
    // Inside a tag only the placeholder itself makes sense, such as in src="…".
    const inTag = before.lastIndexOf("<") > before.lastIndexOf(">");
    const text = inTag ? `{{${field.key}}}` : snippetOf(field);
    area.focus();
    // This is how the browser itself types, so Ctrl+Z takes it back.
    if (document.execCommand("insertText", false, text)) return;
    area.setRangeText(text, area.selectionStart, area.selectionEnd, "end");
    onChange(area.value);
  }

  return (
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <div ref={box}>
          <TextAreaField
            label="HTML"
            value={html}
            onChange={(event) => onChange(event.target.value)}
            rows={18}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="max-h-[70dvh] resize-y font-mono text-base leading-relaxed"
            hint={html.length > MOST_HTML * 0.9 ? `${html.length.toLocaleString("en")} of ${MOST_HTML.toLocaleString("en")} characters` : undefined}
          />
        </div>
        {untouched ? (
          fields.length > 0 && (
            <Button className="self-start" onClick={() => onChange(firstHtml(fields))}>
              Start with all fields
            </Button>
          )
        ) : (
          <>
            {problems.length > 0 && (
              <Notice tone="danger">
                <p>
                  <strong>{problems.length === 1 ? "This has to be put right before you can save:" : "These have to be put right before you can save:"}</strong>
                </p>
                <ul className="flex list-disc flex-col gap-2 pl-5">
                  {problems.map((problem) => (
                    <li key={problem} className="wrap-anywhere">
                      {problem}
                    </li>
                  ))}
                </ul>
              </Notice>
            )}
            {stopped.length > 0 && (
              <Notice tone="warning">
                <p>
                  <strong>You can save this, but it won’t work on the pages:</strong>
                </p>
                <ul className="flex list-disc flex-col gap-2 pl-5">
                  {stopped.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </Notice>
            )}
          </>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-6 text-sm">
        <div>
          <h3 className="text-lg">Placeholders</h3>
          {fields.length === 0 ? (
            <p className="mt-2 text-muted">Every field above gets one as soon as it has a name.</p>
          ) : (
            <>
              <p className="mt-2 text-muted">Press one to put it where the cursor is.</p>
              <ul className="mt-3 flex flex-col gap-3">
                {fields.map((field) => {
                  const text = field.fieldType === "repeater" ? `{{#each ${field.key}}}` : `{{${field.key}}}`;
                  return (
                    <li key={field.key}>
                      <Button size="sm" className="max-w-full font-mono font-normal wrap-anywhere" onClick={() => insert(field)} aria-label={`Insert ${text}`}>
                        {text}
                      </Button>
                      <p className="mt-1 text-muted">
                        {field.label}: {KINDS[field.fieldType].inHtml}
                        {field.fieldType === "select" && ` (${choiceOptions(field).map(({ value }) => value).join(", ")})`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
        <details>
          <summary className="w-fit cursor-pointer font-semibold pointer-coarse:py-3">What works in the HTML</summary>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 [&_code]:whitespace-nowrap">
            <li>All text, lists, tables, links and pictures, and details that open.</li>
            <li>
              Your own CSS, in a style attribute or a <code className="font-mono">{"<style>"}</code>. It counts for the whole page, so begin your class names with a word of their own, such as{" "}
              <code className="font-mono">shop-card</code>.
            </li>
            <li>
              The colors of the theme: <code className="font-mono">var(--primary)</code>, <code className="font-mono">var(--foreground)</code>, <code className="font-mono">var(--surface)</code>,{" "}
              <code className="font-mono">var(--line)</code>.
            </li>
            <li>Not: scripts, onclick, frames such as YouTube or Discord, and fonts from other sites. The site blocks them, so that nobody can slip something in.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
