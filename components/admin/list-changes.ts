import { ignoreFailure } from "@/components/admin/use-changes";
import { swapItems } from "@/lib/move-in-list";

/**
 * The changes an editor makes to a list inside a block's data. `change` hands
 * the function to the newest state of the list, so a click right after leaving
 * a field doesn't undo what the field has just stored.
 */
export function listChanges<Item>(change: (edit: (items: Item[]) => Item[], done?: string) => Promise<void>) {
  return {
    edit: (index: number, patch: Partial<Item>) => change((items) => items.map((item, at) => (at === index ? { ...item, ...patch } : item))),
    move: (index: number, direction: "up" | "down") => ignoreFailure(change((items) => swapItems(items, index, index + (direction === "up" ? -1 : 1)))),
    remove: (index: number) => ignoreFailure(change((items) => items.filter((_, at) => at !== index), "Deleted")),
    add: (item: Item) => ignoreFailure(change((items) => [...items, item])),
  };
}
