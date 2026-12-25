/**
 * The headings of a wiki article, for its table of contents and for the ids
 * the headings carry on the page. A whole article is read on every view, so
 * everything here takes time proportional to its length: no pattern may
 * backtrack over a long run of one character.
 */

export type WikiHeading = {
  level: number;
  text: string;
  id: string;
};

/** Gives each heading of one article its id; equal headings get -2, -3, …
 * Ids hold only letters, digits and single hyphens. In particular no
 * underscore: an element whose id is a global name of the page's own scripts
 * (`__next_f`) would take that name's place. */
export function createWikiHeadingIdFactory() {
  const counts = new Map<string, number>();
  return (text: string) => {
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "section";
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };
}

/** Whether a text could be the id of a heading, for links to a section. */
export function isHeadingId(value: string): boolean {
  return value.length <= 120 && /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(value);
}

/** `## Title ##` → 2 and "Title"; null for a line that is no heading. */
function parseHeading(line: string): { level: number; markdown: string } | null {
  const level = /^ {0,3}(#{1,6})(?=[ \t])/.exec(line)?.[1].length;
  if (!level) return null;

  const content = line.trim().slice(level).trim();
  let end = content.length;
  while (content[end - 1] === "#") end -= 1;
  // Closing signs only count after a space: "Learn C#" keeps its sign.
  const closed = end === 0 || /[ \t]/.test(content[end - 1]);
  return { level, markdown: closed ? content.slice(0, end).trimEnd() : content };
}

/** The words of a heading without the signs that format them. */
function plainText(markdown: string): string {
  return markdown
    .replace(/\[\[(?:[^[\]|]*\|)?([^[\]|]*)\]\]/g, "$1")
    .replace(/\[([^[\]]*)\]\([^()\s]*\)/g, "$1")
    .replace(/\\([!-/:-@[-`{-~])|[*`]/g, "$1");
}

export function extractWikiHeadings(markdown: string): WikiHeading[] {
  const getId = createWikiHeadingIdFactory();
  const headings: WikiHeading[] = [];
  let fence: string | null = null;

  for (const line of markdown.split(/\r?\n/)) {
    const fenceSign = /^ {0,3}(`{3}|~{3})/.exec(line)?.[1];
    if (fenceSign) {
      if (!fence) fence = fenceSign;
      else if (fence === fenceSign) fence = null;
      continue;
    }
    if (fence) continue;

    const heading = parseHeading(line);
    const text = heading && plainText(heading.markdown).trim();
    if (text) headings.push({ level: heading.level, text, id: getId(text) });
  }

  return headings;
}
