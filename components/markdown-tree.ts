import { cellClass } from "@/components/blocks/views/table-view";
import { splitAtWholeWords, typeset } from "@/lib/typeset";
import { createWikiHeadingIdFactory, type WikiHeading } from "@/lib/wiki-headings";

/** A text between Markdown and React, as far as the steps below have to know it. */
type TreeNode = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: TreeNode[] };

export function textOf(node: TreeNode): string {
  return node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join("");
}

/** From the outside in. `visit` may change what is below a node; with `false` it keeps out of there. */
function walk(node: TreeNode, visit: (node: TreeNode) => false | void) {
  if (visit(node) !== false) node.children?.forEach((child) => walk(child, visit));
}

const levelOf = ({ tagName = "" }: TreeNode) => Number(/^h([1-6])$/.exec(tagName)?.[1] ?? 0);

/** The one tag that counts: Markdown has no sign for a key, as in `<kbd>F3</kbd>`. It has to become an element
 * before the cleaning, which drops everything else that was typed as HTML. */
export function keys() {
  const isTag = ({ type, value }: TreeNode, tag: string) => type === "raw" && value?.toLowerCase() === tag;
  return (tree: TreeNode) =>
    walk(tree, (node) => {
      const done: TreeNode[] = [];
      let start = -1;
      for (const child of node.children ?? []) {
        if (start >= 0 && isTag(child, "</kbd>")) {
          done.push({ type: "element", tagName: "kbd", properties: {}, children: done.splice(start).slice(1) });
          start = -1;
        } else {
          if (isTag(child, "<kbd>")) start = done.length;
          done.push(child);
        }
      }
      if (node.children) node.children = done;
    });
}

/** For a page whose title stands above the text already: a text that brings a title of its own moves down a level. */
export function belowTitle() {
  return (tree: TreeNode) => {
    const headings: TreeNode[] = [];
    walk(tree, (node) => void (levelOf(node) && headings.push(node)));
    if (!headings.some((heading) => levelOf(heading) === 1)) return;
    for (const heading of headings) heading.tagName = `h${Math.min(levelOf(heading) + 1, 6)}`;
  };
}

/** Gives every heading its id and lists it in `found`, so that a contents list and the headings can never disagree. */
export function headingIds(found: WikiHeading[]) {
  return () => (tree: TreeNode) => {
    const nextId = createWikiHeadingIdFactory();
    walk(tree, (node) => {
      const level = levelOf(node);
      // The hidden heading above the footnotes has its id already.
      if (!level || node.properties?.id) return;
      const text = textOf(node).trim();
      const id = nextId(text);
      node.properties = { ...node.properties, id };
      if (text) found.push({ level, text, id });
    });
  };
}

/** The first cell of a row names it, as in "TNT | only with permission". An empty cell names nothing, wherever it stands. */
export function tableCells() {
  return (tree: TreeNode) =>
    walk(tree, (node) => {
      if (node.tagName !== "thead" && node.tagName !== "tbody") return;
      for (const row of node.children ?? []) {
        const cells = row.children?.filter(({ type }) => type === "element") ?? [];
        cells.forEach((cell, column) => {
          const text = textOf(cell).trim();
          const scope = node.tagName === "thead" ? "col" : column === 0 && cells.length > 1 ? "row" : undefined;
          cell.tagName = text && scope ? "th" : "td";
          cell.properties = { ...cell.properties, className: cellClass(text, cell.children?.length === 1 && cell.children[0].tagName === "code"), scope: text ? scope : undefined };
        });
      }
    });
}

/** A picture in a paragraph of its own is a figure, and the title of the picture is its caption. */
export function figures() {
  const pictureIn = (node: TreeNode): TreeNode | undefined => (node.tagName === "img" ? node : node.tagName === "a" && node.children?.length === 1 ? pictureIn(node.children[0]) : undefined);
  return (tree: TreeNode) =>
    walk(tree, (node) => {
      node.children = node.children?.flatMap((child) => {
        const parts = child.tagName === "p" ? (child.children ?? []).filter((part) => part.type !== "text" || part.value?.trim()) : [];
        if (parts.length === 0 || !parts.every(pictureIn)) return child;
        return parts.map((part): TreeNode => {
          const { title: caption, ...properties } = pictureIn(part)?.properties ?? {};
          Object.assign(pictureIn(part)!, { properties });
          const words = { type: "element", tagName: "figcaption", properties: {}, children: [{ type: "text", value: String(caption) }] };
          return { type: "element", tagName: "figure", properties: { className: "picture" }, children: caption ? [part, words] : [part] };
        });
      });
    });
}

/** Real quotation marks and the like in running text. After `headingIds`, because the ids are made from what was typed. */
export function typesetting() {
  return (tree: TreeNode) =>
    walk(tree, (node) => {
      if (node.tagName === "code" || node.tagName === "kbd" || (node.tagName === "span" && node.properties?.className === "whole")) return false;
      node.children = node.children?.flatMap((child) => {
        if (child.type !== "text") return child;
        return splitAtWholeWords(typeset(child.value ?? "")).map(({ text, whole }): TreeNode => {
          const words = { type: "text", value: text };
          return whole ? { type: "element", tagName: "span", properties: { className: "whole" }, children: [words] } : words;
        });
      });
    });
}
