/**
 * What a printer does to a typed text: real apostrophes and quotation marks,
 * 3×3 instead of 3x3, and no line that begins with a dash. Never for code,
 * commands or addresses, where every sign counts.
 */
export function typeset(text: string): string {
  return text
    .replace(/(\d)x(?=\d)/g, "$1×")
    .replace(/(?<=^|[\s([{—–])"(?=\S)|(?<=[\s([{—–])"$/g, "“")
    .replaceAll('"', "”")
    .replaceAll("'", "’")
    .replace(/ (?:—|--) /g, "\u00a0— ")
    .replace(/(\d) (?=[AP]M\b)/g, "$1\u00a0");
}

/** Cuts a text around its hyphenated words of up to `longest` characters ("in-game"): these must not be torn apart at the end of a line. */
export function splitAtWholeWords(text: string, longest = 10): { text: string; whole: boolean }[] {
  const parts: { text: string; whole: boolean }[] = [];
  let end = 0;
  for (const { 0: word, index } of text.matchAll(/(?<![\w-])\w+(?:-\w+)+(?![\w-])/g)) {
    if (word.length > longest) continue;
    if (index > end) parts.push({ text: text.slice(end, index), whole: false });
    parts.push({ text: word, whole: true });
    end = index + word.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), whole: false });
  return parts;
}
