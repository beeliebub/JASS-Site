import type { BlockFieldType } from "@/lib/validation/block-definitions";

export type Kind = BlockFieldType;

type KindInfo = {
  name: string;
  /** What whoever fills it in gets to do. */
  text: string;
  /** What its placeholder turns into in HTML of one's own. */
  inHtml: string;
};

export const KINDS: Record<Kind, KindInfo> = {
  text: { name: "Text", text: "One line, such as a heading.", inHtml: "the text" },
  richText: { name: "Long text", text: "Paragraphs with bold words, lists and links.", inHtml: "finished HTML, so it can’t stand inside a tag" },
  number: { name: "Number", text: "Only a number fits in.", inHtml: "the number" },
  boolean: { name: "Yes or no", text: "A box to tick.", inHtml: "the word true, or nothing at all" },
  image: { name: "Picture", text: "Uploaded, or taken from another site.", inHtml: "the address of the picture" },
  color: { name: "Color", text: "Picked from a palette.", inHtml: "the color, such as #13633a" },
  link: { name: "Link", text: "Leads to another page or site.", inHtml: "the address it leads to" },
  select: { name: "Choice", text: "One of a few that you set here.", inHtml: "the short form of what was chosen" },
  repeater: { name: "Repeating rows", text: "As many rows as somebody needs, all with the same fields. Good for prices or a team.", inHtml: "everything between the two, once for every row" },
};

/** A yes or no always has an answer, and there can always be no rows. */
export const canStayEmpty = (kind: Kind) => kind !== "boolean" && kind !== "repeater";

export type Look = "stacked" | "banner" | "split" | "repeaterGrid" | "html";

export const LOOKS: Record<Look, { name: string; text: string }> = {
  stacked: { name: "One below the other", text: "All fields in their order. Fits everything." },
  banner: { name: "Large picture", text: "The first picture on top, with the first text as a heading below it, and then the rest." },
  split: { name: "Picture beside text", text: "The first picture on one side, and on the other the first text as a heading, and the rest." },
  repeaterGrid: { name: "Cards", text: "The first repeating rows as cards side by side, and then the rest." },
  html: { name: "HTML of your own", text: "You write it yourself. Placeholders such as {{heading}} stand for what people fill in." },
};

/** What a look is made around, for a word of warning when the block has no such field. */
export const NEEDS: Partial<Record<Look, Kind>> = { banner: "image", split: "image", repeaterGrid: "repeater" };
