"use client";

import { useId, useState } from "react";
import { parseHex, rgbToHex } from "@/lib/color";

type ColorFieldProps = {
  label: string;
  /** Where the color is seen. */
  hint: string;
  /** What stands in the text field, also while it is no color yet. */
  typed: string;
  /** The last thing in there that was a color. */
  color: string;
  onChange: (typed: string) => void;
  /** Somebody has tried to save. */
  tried: boolean;
};

export const NO_COLOR = "Write it like #2f7d4f: six digits or letters from a to f.";

/** One color of a theme: picked in the browser's own window for colors, or typed. */
export function ColorField({ label, hint, typed, color, onChange, tried }: ColorFieldProps) {
  const id = useId();
  const [left, setLeft] = useState(false);
  const wrong = !parseHex(typed);
  // Not while it is being typed: then every color is wrong at first.
  const showError = wrong && (left || tried);

  return (
    <div className="field content-start">
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <div className="flex gap-2">
        <input type="color" value={color} onChange={(event) => onChange(event.target.value)} aria-label={`Pick a color: ${label}`} className="h-11 w-14 shrink-0 cursor-pointer border border-border-strong bg-background p-1" />
        <input
          id={id}
          value={typed}
          onChange={(event) => {
            setLeft(false);
            onChange(event.target.value);
          }}
          onBlur={() => {
            setLeft(true);
            const rgb = parseHex(typed);
            if (rgb) onChange(rgbToHex(rgb));
          }}
          aria-invalid={showError || undefined}
          aria-describedby={`${id}-hint${showError ? ` ${id}-error` : ""}`}
          maxLength={30}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          className="control max-w-36 font-mono"
        />
      </div>
      {showError && (
        <p id={`${id}-error`} role="alert" className="field__error">
          {NO_COLOR}
        </p>
      )}
      <p id={`${id}-hint`} className="field__note">
        {hint}
      </p>
    </div>
  );
}
