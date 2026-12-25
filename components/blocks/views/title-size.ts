import type { CSSProperties } from "react";
import { splitAtWholeWords } from "@/lib/typeset";

/** How wide the letters of the display type are, in em, at the weight of a cover. The size of a title follows from it, before the browser has drawn anything. */
const LETTER_WIDTHS: readonly [letters: RegExp, width: number][] = [
  [/[fijlt\s.,:;!'’()|·-]/, 0.47],
  [/[cersz]/, 0.61],
  [/[JS]/, 0.71],
  [/[mw]/, 1.05],
  [/[MW@%]/, 1.25],
  [/[a-z\d]/, 0.73],
  [/[A-Z]/, 0.93],
];

/** For everything else, from “Æ” to “築”. */
const ANY_LETTER = 1.2;

export function textWidth(text: string): number {
  return [...text].reduce((sum, letter) => {
    const withoutAccent = letter.normalize("NFD")[0];
    return sum + (LETTER_WIDTHS.find(([letters]) => letters.test(withoutAccent))?.[1] ?? ANY_LETTER);
  }, 0);
}

/** A long word may be parted after its hyphens, a short one stays whole (`Title` in components/words.tsx). */
export function widestWord(text: string): number {
  const pieces = splitAtWholeWords(text, 14).flatMap(({ text: part, whole }) => (whole ? part : part.split(/\s+|(?<=-)/)));
  return Math.max(0, ...pieces.map(textWidth));
}

/** A word wider than this may be broken. To make it fit, the whole title would have to be too small. */
const BREAKS_FROM = 12.5;

/** What app/styles/covers.css needs to choose the size of a title: whether it fills many lines, and its widest word, which has to fit into one. */
export function titleSize(title: string): { "data-long"?: true; style: CSSProperties } {
  return {
    "data-long": title.length > 46 || undefined,
    style: { "--widest-word": Math.min(widestWord(title), BREAKS_FROM).toFixed(2) } as CSSProperties,
  };
}
