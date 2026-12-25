"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** With a doctype, or the browser would lay everything out by the rules of 1998. */
const EMPTY_PAGE = '<!doctype html><html lang="en"><head><title>Preview</title></head><body style="display: flow-root; padding-bottom: 2.5rem"></body></html>';

const LOWEST = 120;
const HIGHEST = 640;

/** Gives the page in the frame the look of the one around it, and resolves once its styles are there. */
async function dress(page: Document) {
  const sheets = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((sheet) => page.importNode(sheet, true));
  const loaded = sheets.filter(({ localName }) => localName === "link").map((link) => new Promise((done) => ["load", "error"].forEach((event) => link.addEventListener(event, done))));
  page.head.append(...sheets);
  await Promise.all(loaded);
}

function copyTheme(page: Document) {
  for (const name of ["class", "data-theme"]) page.documentElement.setAttribute(name, document.documentElement.getAttribute(name) ?? "");
}

/**
 * Shows something the way it looks on a page, in a small page of its own. So
 * a <style> in there can't change the editor around it, and the rules for
 * phones go by the width of this frame. Links in it lead nowhere.
 */
export function PreviewFrame({ title, children }: { title: string; children: ReactNode }) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [height, setHeight] = useState(LOWEST);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    if (!body) return;
    const page = body.ownerDocument;
    const theme = new MutationObserver(() => copyTheme(page));
    theme.observe(document.documentElement, { attributeFilter: ["class", "data-theme"] });
    const size = new ResizeObserver(() => setHeight(Math.min(Math.max(body.offsetHeight, LOWEST), HIGHEST)));
    size.observe(body);
    const stay = (event: Event) => {
      if (event.type === "submit" || (event.target as Element).closest("a")) event.preventDefault();
    };
    page.addEventListener("click", stay, true);
    page.addEventListener("submit", stay, true);
    return () => {
      theme.disconnect();
      size.disconnect();
      page.removeEventListener("click", stay, true);
      page.removeEventListener("submit", stay, true);
    };
  }, [body]);

  return (
    <div className="flex flex-col gap-4">
      <div className="pick max-md:hidden" role="group" aria-label="Width of the preview">
        <button type="button" aria-pressed={!narrow} onClick={() => setNarrow(false)}>
          Computer
        </button>
        <button type="button" aria-pressed={narrow} onClick={() => setNarrow(true)}>
          Phone
        </button>
      </div>
      <iframe
        title={title}
        srcDoc={EMPTY_PAGE}
        onLoad={(event) => {
          const page = event.currentTarget.contentDocument;
          if (!page) return;
          copyTheme(page);
          void dress(page).then(() => setBody(page.body));
        }}
        style={{ height, width: narrow ? "24.375rem" : "100%" }}
        className="max-w-full border-2 border-line bg-background"
      />
      {body && createPortal(children, body)}
    </div>
  );
}
