"use client";

import { EditableText } from "@/components/admin/editable-text";
import { AddButton } from "@/components/admin/list-controls";
import { listChanges } from "@/components/admin/list-changes";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { ItemSettings } from "@/components/blocks/editors/item-settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { TocFrame } from "@/components/blocks/views/toc-view";
import { createWikiHeadingIdFactory } from "@/lib/wiki-headings";

const MAX_ENTRIES = 30;

export function TocEditor({ data: { heading = "", items }, onSaveData }: BlockEditorProps<"toc">) {
  const entries = listChanges<BlockData<"toc">["items"][number]>((edit, done) => onSaveData((current) => ({ ...current, items: edit(current.items) }), done));
  const keys = useItemKeys(items);
  return (
    <TocFrame
      heading={<EditableText wraps value={heading} onSave={(next) => onSaveData((current) => ({ ...current, heading: next }))} label="heading of the list" allowEmpty placeholder="Heading (optional)" />}
      footer={
        <>
          <AddButton disabled={items.length >= MAX_ENTRIES} onClick={() => entries.add({ label: "New entry", anchor: "place-on-this-page" })} className="mt-5">
            Add entry
          </AddButton>
          <p className="mt-3 max-w-xl text-sm text-muted">An entry jumps to a heading on this page. Type the words of the heading, and the place gets its right name by itself: “Claiming land” becomes claiming-land.</p>
        </>
      }
    >
      {items.map(({ label, anchor }, index) => (
        <li key={keys[index]} className="flow-root pb-5">
          <EditableText wraps value={label} onSave={(next) => entries.edit(index, { label: next })} label={`text of entry ${index + 1}`} />
          <p className="mt-3.5 flex flex-wrap items-baseline gap-2.5 text-sm text-muted">
            jumps to: <EditableText wraps value={anchor} onSave={(next) => entries.edit(index, { anchor: createWikiHeadingIdFactory()(next) })} label={`heading entry ${index + 1} jumps to`} className="min-w-0 wrap-anywhere" />
          </p>
          <ItemSettings what="entry" name={label} index={index} count={items.length} onMove={(direction) => entries.move(index, direction)} onDelete={() => entries.remove(index)} />
        </li>
      ))}
    </TocFrame>
  );
}
