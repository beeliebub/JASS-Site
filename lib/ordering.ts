import type { Prisma } from "@/app/generated/prisma/client";

/**
 * The sequence of everything an admin can move: blocks on a page, cards in a
 * grid, rule sections, rules, menu entries.
 *
 * `order` is a row's place in its list, counted from 0 without gaps, and only
 * this module writes it. A browser asks for "up" or "down" and never sends a
 * number: its numbers are as old as its last page load, and writing them back
 * after somebody else has inserted something gives two rows the same place.
 *
 * Neighbors that shift by one because of an insertion or a deletion haven't
 * been changed by anybody, so their new numbers get no history entries.
 */

type OrderedTable = "block" | "feature" | "ruleSection" | "rule" | "navItem";

/** One list: a table and the row its items belong to (null: the top level of the menu). */
export type OrderedList = { table: OrderedTable; parentId: string | null };

/** For every query that reads such a list. The id decides between rows that
 * share a number, so that all readers agree on one sequence. */
export const inOrder = [{ order: "asc" }, { id: "asc" }] satisfies { order?: "asc"; id?: "asc" }[];

const PARENT_FIELD = {
  block: "pageId",
  feature: "blockId",
  ruleSection: "blockId",
  rule: "sectionId",
  navItem: "parentId",
} as const satisfies Record<OrderedTable, string>;

/** What the five Prisma delegates have in common. */
type OrderedDelegate = {
  findMany(args: object): Promise<{ id: string; order: number }[]>;
  updateMany(args: { where: { id: string }; data: { order: number } }): Promise<unknown>;
};

const delegate = (tx: Prisma.TransactionClient, { table }: OrderedList) => tx[table] as unknown as OrderedDelegate;

function rowsOf(tx: Prisma.TransactionClient, list: OrderedList) {
  return delegate(tx, list).findMany({
    where: { [PARENT_FIELD[list.table]]: list.parentId },
    orderBy: inOrder,
    select: { id: true, order: true },
  });
}

async function idsOf(tx: Prisma.TransactionClient, list: OrderedList): Promise<string[]> {
  return (await rowsOf(tx, list)).map((row) => row.id);
}

/** Numbers the list so that its rows stand in the sequence of `ids`. */
async function arrange(tx: Prisma.TransactionClient, list: OrderedList, ids: readonly string[]): Promise<void> {
  const places = new Map(ids.map((id, place) => [id, place]));
  for (const { id, order } of await rowsOf(tx, list)) {
    const place = places.get(id);
    if (place !== undefined && place !== order) await delegate(tx, list).updateMany({ where: { id }, data: { order: place } });
  }
}

/** The place of a new last item. */
export async function nextPlace(tx: Prisma.TransactionClient, list: OrderedList): Promise<number> {
  await closeGaps(tx, list);
  return (await rowsOf(tx, list)).length;
}

/** To be called after an item has left the list. */
export async function closeGaps(tx: Prisma.TransactionClient, list: OrderedList): Promise<void> {
  await arrange(tx, list, await idsOf(tx, list));
}

/** Puts one of the list's rows at `place`; beyond the end means last. */
export async function moveTo(tx: Prisma.TransactionClient, list: OrderedList, id: string, place: number): Promise<void> {
  const ids = (await idsOf(tx, list)).filter((other) => other !== id);
  ids.splice(place, 0, id);
  await arrange(tx, list, ids);
}

export type Direction = "up" | "down";

/** Swaps a row with its neighbor. Says where it stood and stands now, and how the list runs. */
export async function moveByOne(tx: Prisma.TransactionClient, list: OrderedList, id: string, direction: Direction) {
  const ids = await idsOf(tx, list);
  const from = ids.indexOf(id);
  const to = Math.min(Math.max(from + (direction === "up" ? -1 : 1), 0), ids.length - 1);
  await moveTo(tx, list, id, to);
  return { from, to, ids: await idsOf(tx, list) };
}

/** The rows above `id`, top to bottom. Kept with a deletion, because a number
 * alone would lead to the wrong place as soon as the list has changed. */
export async function idsAbove(tx: Prisma.TransactionClient, list: OrderedList, id: string): Promise<string[]> {
  const ids = await idsOf(tx, list);
  return ids.slice(0, Math.max(ids.indexOf(id), 0));
}

/** Puts a restored row behind the nearest of the rows that stood above it and
 * still exist, or first if there is none. */
export async function moveBehind(tx: Prisma.TransactionClient, list: OrderedList, id: string, above: readonly string[]): Promise<void> {
  const ids = (await idsOf(tx, list)).filter((other) => other !== id);
  const neighbor = above.findLast((other) => ids.includes(other));
  await moveTo(tx, list, id, neighbor === undefined ? 0 : ids.indexOf(neighbor) + 1);
}

/** Gives a restored row its old place. Entries from before `above` was recorded know only its number. */
export async function putBack(tx: Prisma.TransactionClient, list: OrderedList, id: string, { above, order }: { above?: unknown; order?: unknown }) {
  if (Array.isArray(above)) await moveBehind(tx, list, id, above as string[]);
  else await moveTo(tx, list, id, Number(order));
}
