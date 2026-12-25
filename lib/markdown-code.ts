/**
 * Splits a text at its inline code and code fences, so that whatever else is
 * looked for in it (links, formatting) leaves code alone.
 *
 * A run of signs is closed by the next run of the same length; one that is
 * never closed is ordinary text. The runs are collected first and paired from
 * the end, because searching ahead from each of them would take quadratic time
 * on a text full of them.
 */
export function splitCode(text: string, signs = /`+|~{3,}/g): { text: string; code: boolean }[] {
  const runs = [...text.matchAll(signs)];
  const closedBy: (number | undefined)[] = [];
  const next = new Map<string, number>();
  for (let index = runs.length - 1; index >= 0; index -= 1) {
    closedBy[index] = next.get(runs[index][0]);
    next.set(runs[index][0], index);
  }

  const parts: { text: string; code: boolean }[] = [];
  let end = 0;
  for (let index = 0; index < runs.length; index += 1) {
    const close = closedBy[index];
    if (close === undefined) continue;
    const start = runs[index].index;
    const stop = runs[close].index + runs[close][0].length;
    parts.push({ text: text.slice(end, start), code: false }, { text: text.slice(start, stop), code: true });
    end = stop;
    index = close;
  }
  parts.push({ text: text.slice(end), code: false });
  return parts.filter((part) => part.text !== "");
}
