import type { ClientBlock } from "@/components/blocks/types";

/** A block by itself, or an article with the blocks that belong to it. */
type PagePart = { block: ClientBlock } | ArticleGroup;

type ArticleGroup = { article: ClientBlock; facts: ClientBlock[]; before: ClientBlock[]; after: ClientBlock[] };

/** Blocks that go on with a text. Every other kind starts something new, with a line or a field of its own. */
const GOES_ON = new Set<ClientBlock["type"]>(["wikiArticle", "infobox", "richText", "callout", "image", "table", "code", "accordion", "serverStatus", "custom"]);
/** The same for these, as long as they have no heading. */
const GOES_ON_WITHOUT_HEADING = new Set<ClientBlock["type"]>(["toc", "wikiIndex"]);

function goesOn({ type, data }: ClientBlock): boolean {
  return GOES_ON.has(type) || (GOES_ON_WITHOUT_HEADING.has(type) && !(data as { heading?: string }).heading);
}

/**
 * Puts together what a reader takes for one article. An admin places the
 * facts, the text, a notice and some questions as blocks below each other, and
 * no setting says that they belong together. It follows from their order:
 * facts directly before or after a text are its facts, and whatever goes on
 * with a text stands in the column of that text.
 */
export function articleGroups(blocks: readonly ClientBlock[]): PagePart[] {
  const parts: PagePart[] = [];
  let run: ClientBlock[] = [];

  const endRun = () => {
    parts.push(...groupsIn(run));
    run = [];
  };
  for (const block of blocks) {
    if (goesOn(block)) run.push(block);
    else {
      endRun();
      parts.push({ block });
    }
  }
  endRun();
  return parts;
}

/** Blocks that all go on with each other, as groups around their articles. */
function groupsIn(run: ClientBlock[]): PagePart[] {
  const groups: ArticleGroup[] = [];
  let waiting: ClientBlock[] = [];
  for (const block of run) {
    if (block.type !== "wikiArticle") {
      waiting.push(block);
      continue;
    }
    const facts = takeFacts(waiting, "last");
    const previous = groups.at(-1);
    if (previous) {
      previous.facts.push(...takeFacts(waiting, "first"));
      previous.after = waiting;
    }
    groups.push({ article: block, facts, before: previous ? [] : waiting, after: [] });
    waiting = [];
  }
  const last = groups.at(-1);
  if (!last) return run.map((block) => ({ block }));
  last.facts.push(...takeFacts(waiting, "first"));
  last.after = waiting;
  return groups;
}

/** Takes the facts boxes off one end of the list. */
function takeFacts(blocks: ClientBlock[], end: "first" | "last"): ClientBlock[] {
  const isOther = ({ type }: ClientBlock) => type !== "infobox";
  if (end === "last") return blocks.splice(blocks.findLastIndex(isOther) + 1);
  const next = blocks.findIndex(isOther);
  return blocks.splice(0, next < 0 ? blocks.length : next);
}
