"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/button";

const SHOWN_MS = { Copied: 1500, Selected: 4000 };

type CopyButtonProps = {
  text: string;
  label?: string;
  /** Which text it is, where several such buttons stand on a page: only screen readers get to hear it. */
  of?: string;
  className?: string;
};

/**
 * Copies `text`. A browser may refuse that, for example at an address without
 * https. The text is then selected on the page instead: whatever stands beside
 * the button, or in the same window, and is marked with `data-copied-text`.
 */
export function CopyButton({ text, label = "Copy", of, className = buttonClass("secondary", "sm") }: CopyButtonProps) {
  const [done, setDone] = useState<keyof typeof SHOWN_MS | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), SHOWN_MS[done]);
    return () => clearTimeout(timer);
  }, [done]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone("Copied");
    } catch {
      const near = [button.current?.parentElement, button.current?.closest("dialog")];
      const shown = near.map((place) => place?.querySelector("[data-copied-text]")).find(Boolean);
      if (!shown) return;
      getSelection()?.selectAllChildren(shown);
      setDone("Selected");
    }
  }

  return (
    <button ref={button} type="button" onClick={() => void copy()} className={className}>
      {/* Both words take up their place, so the button keeps its width. */}
      <span className="copy" aria-live="polite">
        <span className={done ? "copy__other" : ""} aria-hidden={done ? true : undefined}>
          {label}
        </span>
        {done && <span>{done}</span>}
      </span>
      {of && <span className="sr-only">{of}</span>}
    </button>
  );
}
