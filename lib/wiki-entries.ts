import type { Feature } from "@/app/generated/prisma/client";
import type { WikiEntry } from "@/components/blocks/types";
import { addressFromTitle } from "@/lib/address-from-title";
import { plateFor } from "@/lib/plates/names";
import { leadsNowhere, pageSlugOf } from "@/lib/routes";
import type { WikiPageReference } from "@/lib/wiki-links";

/** The id a card has on its page, so that a link can lead straight to it. */
export function cardAnchor({ id, title }: Pick<Feature, "id" | "title">): string {
  return addressFromTitle(title) || id;
}

/** The cards of the wiki's front page, numbered in their order there. */
export function wikiEntriesFrom(cards: readonly Feature[], openPages: readonly WikiPageReference[]): WikiEntry[] {
  const open = new Set(openPages.map(({ slug }) => slug));
  return cards.map((card, index) => ({
    number: index + 1,
    title: card.title,
    plate: plateFor(card.icon),
    href: card.href && !leadsNowhere(card.href, open) ? card.href : `/wiki#${cardAnchor(card)}`,
  }));
}

/** The articles before and after this one, in the order of the cards that open them. */
export function neighborsOf(slug: string, entries: readonly WikiEntry[]): { before?: WikiEntry; after?: WikiEntry } {
  // Several cards can lead to the same article, for example to different parts of it.
  const articles = entries.filter(({ href }, index) => {
    const article = pageSlugOf(href);
    return article?.startsWith("wiki/") && entries.findIndex((entry) => pageSlugOf(entry.href) === article) === index;
  });
  const place = articles.findIndex(({ href }) => pageSlugOf(href) === slug);
  return place < 0 ? {} : { before: articles[place - 1], after: articles[place + 1] };
}
