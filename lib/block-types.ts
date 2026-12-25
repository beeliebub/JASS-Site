/**
 * Block type ids and their labels. Kept free of zod so Client Components can
 * import them: anything they import from lib/validation/ ships the whole
 * validation library to every visitor.
 */
export const BLOCK_TYPES = [
  "hero",
  "ruleList",
  "featureGrid",
  "postList",
  "postDisplay",
  "pageHeader",
  "callout",
  "linkGrid",
  "richText",
  "image",
  "ctaBanner",
  "code",
  "accordion",
  "table",
  "toc",
  "serverStatus",
  "wikiIndex",
  "infobox",
  "wikiArticle",
] as const;

export type BlockType = (typeof BLOCK_TYPES)[number];

export const isBlockType = (value: string): value is BlockType => (BLOCK_TYPES as readonly string[]).includes(value);

/** What admins read: in the picker, above each block in edit mode, and in the list of changes. */
export const BLOCK_TYPE_INFO: Record<BlockType, { label: string; description: string }> = {
  pageHeader: { label: "Page title", description: "The colored area at the top of a page: title, introduction and a drawing." },
  wikiArticle: { label: "Article", description: "A long text with headings, lists, links and tables. Can show its own table of contents." },
  richText: { label: "Text", description: "A shorter text with links and lists." },
  callout: { label: "Notice box", description: "One box for a tip or a warning." },
  infobox: { label: "Facts box", description: "A picture and short facts side by side, for example what an item costs." },
  table: { label: "Table", description: "Rows and columns, for example commands and what they do." },
  accordion: { label: "Questions and answers", description: "Questions that open their answer when clicked." },
  code: { label: "Text to copy", description: "Commands or settings with a copy button." },
  image: { label: "Picture", description: "One picture with a caption." },
  featureGrid: { label: "Wiki entries", description: "Numbered entries with a drawing and a short text, each leading to its article." },
  linkGrid: { label: "Signs", description: "Signs that each lead to another page." },
  ctaBanner: { label: "Banner with a button", description: "One sentence and one button across the page." },
  wikiIndex: { label: "List of pages", description: "Lists the pages below an address, such as all of /wiki, and stays up to date by itself." },
  toc: { label: "Jump links", description: "Links to headings on this page, put together by hand." },
  serverStatus: { label: "Server status", description: "Says whether a server is online and how many are playing." },
  postDisplay: { label: "Latest news", description: "The newest posts of the whole site, all of them or only some tags." },
  postList: { label: "News", description: "The place where news posts are written and listed." },
  ruleList: { label: "Rules or steps", description: "Numbered rules in sections, or a few steps to follow." },
  hero: { label: "Welcome area", description: "Server name, tagline and address, as on the home page." },
};
