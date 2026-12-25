/**
 * Compares two texts for the change history: by lines first, then word by
 * word inside the lines that differ, so that a changed number in a long
 * paragraph can be seen at a glance.
 */

export type DiffPart = { kind: "same" | "removed" | "added"; text: string };

/** Beyond this many comparisons the texts are shown one after the other
 * instead: the page has to stay usable. */
const MAX_CELLS = 1_000_000;

function diff(before: string[], after: string[]): DiffPart[] {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before.at(-1 - end) === after.at(-1 - end)) end++;

  const [a, b] = [before.slice(start, before.length - end), after.slice(start, after.length - end)];
  const parts: DiffPart[] = [];
  const add = (kind: DiffPart["kind"], tokens: string[]) => {
    if (tokens.length === 0) return;
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += tokens.join("");
    else parts.push({ kind, text: tokens.join("") });
  };

  add("same", before.slice(0, start));
  if (a.length * b.length > MAX_CELLS) {
    add("removed", a);
    add("added", b);
  } else {
    // common[i][j]: the most tokens that a from i and b from j have in common.
    const width = b.length + 1;
    const common = new Uint32Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        common[i * width + j] =
          a[i] === b[j] ? common[(i + 1) * width + j + 1] + 1 : Math.max(common[(i + 1) * width + j], common[i * width + j + 1]);
      }
    }
    let [i, j] = [0, 0];
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) {
        add("same", [a[i++]]);
        j++;
      } else if (j >= b.length || (i < a.length && common[(i + 1) * width + j] >= common[i * width + j + 1])) {
        add("removed", [a[i++]]);
      } else {
        add("added", [b[j++]]);
      }
    }
  }
  add("same", before.slice(before.length - end));
  return parts;
}

const lines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
const words = (text: string) => text.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];

const letters = (parts: DiffPart[], kind: DiffPart["kind"]) =>
  parts.reduce((sum, part) => sum + (part.kind === kind ? part.text.replace(/\s/g, "").length : 0), 0);

/** Word by word where most of the text has stayed; a sentence that was
 * written anew is easier to read as the old one followed by the new one. */
function diffWords(removed: DiffPart, added: DiffPart): DiffPart[] {
  const parts = diff(words(removed.text), words(added.text));
  const mostlyKept = letters(parts, "same") > Math.max(letters(parts, "removed"), letters(parts, "added"));
  if (mostlyKept) return parts;
  return removed.text.endsWith("\n") ? [removed, added] : [removed, { kind: "same", text: "\n" }, added];
}

export function diffTexts(before: string, after: string): DiffPart[] {
  const parts = diff(lines(before), lines(after));
  return parts.flatMap((part, index) => {
    if (part.kind === "added" && parts[index - 1]?.kind === "removed") return [];
    const next = parts[index + 1];
    return part.kind === "removed" && next?.kind === "added" ? diffWords(part, next) : [part];
  });
}

/** Only the lines that differ, with a sign before each: "-" for what goes, "+" for what comes. "…" stands for unchanged lines between two changes. */
export function changedLines(before: string, after: string): string {
  // Without a line break at the end, the last line would differ as soon as something is added below it.
  const linesOf = (text: string) => (text ? lines(`${text}\n`) : []);
  return diff(linesOf(before), linesOf(after))
    .flatMap(({ kind, text }, index, { length }) => {
      if (kind === "same") return index > 0 && index < length - 1 ? ["…"] : [];
      return text.trimEnd().split("\n").map((line) => `${kind === "removed" ? "-" : "+"} ${line}`);
    })
    .join("\n");
}

/** Leaves out the middle of long unchanged stretches, keeping what stands next to a change. */
export function shortenUnchanged(parts: DiffPart[], context = 160): DiffPart[] {
  return parts.map((part, index) => {
    if (part.kind !== "same") return part;
    const [first, last] = [index === 0, index === parts.length - 1];
    if (part.text.length <= context * 2 + 40 || (first && last)) return part;
    const head = first ? "" : part.text.slice(0, context);
    const tail = last ? "" : part.text.slice(-context);
    return { ...part, text: `${head} […] ${tail}`.trim() };
  });
}
