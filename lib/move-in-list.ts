/** The list with two of its items in each other's place. */
export function swapItems<Item>(items: readonly Item[], from: number, to: number): Item[] {
  const moved = [...items];
  if (from in moved && to in moved) [moved[from], moved[to]] = [moved[to], moved[from]];
  return moved;
}

/** Shows a row one place further up or down. The server does the same with the
 * list as it is there (lib/ordering.ts), and its answer replaces this one. */
export function moveInList<Row extends { id: string }>(rows: readonly Row[], id: string, direction: "up" | "down"): Row[] {
  const from = rows.findIndex((row) => row.id === id);
  return swapItems(rows, from, from + (direction === "up" ? -1 : 1));
}
