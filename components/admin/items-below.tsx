import type { ReactNode } from "react";
import { ItemList } from "@/components/admin/page-parts";

/** A list inside an item of another list. The line at its side shows how far it reaches. */
export function ItemsBelow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-1 border-l-2 border-line pl-4 sm:pl-6 [&>.items]:border-0">
      <ItemList label={label}>{children}</ItemList>
    </div>
  );
}
