"use client";

import { useState } from "react";

type Entry = {
  key: number;
  /** What the item contains, and behind that everything it has contained before. */
  contents: string[];
};

type Known = { entries: Entry[]; nextKey: number };

/** The entries for a changed list. Each item is looked for among those that were there before, by the surest sign first. */
function follow({ entries, nextKey }: Known, contents: string[]): Known {
  const free = new Set(entries);
  const found: (Entry | undefined)[] = contents.map(() => undefined);
  const claim = (fits: (entry: Entry, content: string, index: number) => boolean) =>
    contents.forEach((content, index) => {
      const entry = found[index] ? undefined : [...free].find((candidate) => fits(candidate, content, index));
      if (!entry) return;
      free.delete(entry);
      found[index] = entry;
    });

  claim((entry, content, index) => entry === entries[index] && entry.contents[0] === content);
  claim((entry, content) => entry.contents[0] === content);
  // A change that can't be stored is taken back, and the item is what it was.
  claim((entry, content) => entry.contents.includes(content));
  // Somebody has changed the item itself.
  claim((entry, _content, index) => entry === entries[index]);

  let unused = nextKey;
  return {
    entries: contents.map((content, index) => {
      const { key, contents: earlier } = found[index] ?? { key: unused++, contents: [] };
      return { key, contents: [content, ...earlier.filter((other) => other !== content)] };
    }),
    nextKey: unused,
  };
}

/**
 * A key for every item of a list whose items have no id. It stays with its item while others are added, moved and
 * deleted. With its place as the key, a text that somebody is still writing would stay at that place instead, and
 * be stored in the item that has moved there.
 */
export function useItemKeys(items: readonly unknown[]): number[] {
  const contents = items.map((item) => JSON.stringify(item));
  const [known, setKnown] = useState(() => follow({ entries: [], nextKey: 0 }, contents));
  const same = contents.length === known.entries.length && contents.every((content, index) => content === known.entries[index].contents[0]);
  const current = same ? known : follow(known, contents);
  if (current !== known) setKnown(current);
  return current.entries.map(({ key }) => key);
}
