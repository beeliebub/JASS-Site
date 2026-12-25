"use client";

import Link from "next/link";
import { useState } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { editorLink, useBackFromEditor } from "@/components/admin/editor-link";
import { DeleteButton } from "@/components/admin/list-controls";
import { LockedNotice } from "@/components/admin/locked-notice";
import { PageLinks, UsedOn } from "@/components/admin/page-links";
import { AdminPage, EmptyNote, Item, ItemList } from "@/components/admin/page-parts";
import { ignoreFailure, useChanges } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { Button, buttonClass } from "@/components/ui/button";
import { Dialog, useConfirm } from "@/components/ui/dialog";
import { callApi } from "@/lib/api-client";
import { countOf } from "@/lib/format";
import type { OwnBlockSummary } from "@/lib/own-blocks";

/** /admin/block-types: the blocks admins have designed themselves. */
export function OwnBlocksAdmin({ blocks: stored }: { blocks: OwnBlockSummary[] }) {
  const [blocks, change] = useChanges(stored);
  const { editingEnabled } = useEditMode();
  const confirm = useConfirm();
  const focusAfter = useFocusAfter(blocks);
  const [inUse, setInUse] = useState<OwnBlockSummary | null>(null);
  useBackFromEditor();

  async function remove(block: OwnBlockSummary, index: number) {
    if (block.pages.length > 0) return setInUse(block);
    const sure = await confirm({ title: `Delete “${block.name}”?`, text: "It is not on any page. You can bring it back under Admin > Changes.", action: "Delete own block", danger: true });
    if (!sure) return;
    focusAfter(editorLink(blocks[index + 1] ?? blocks[index - 1]));
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== block.id),
        () => callApi(`/api/block-definitions/${block.id}`, { method: "DELETE" }),
        "Deleted",
      ),
    );
  }

  return (
    <AdminPage
      title="Own blocks"
      intro="Design blocks of your own when those that come with the site can’t show what you need. To put one on a page, open the page, switch on “Edit” and press “Add block”."
      action={
        editingEnabled ? (
          <Link id={editorLink()} href="/admin/block-types/new" className={buttonClass("primary")}>
            New own block
          </Link>
        ) : (
          <Button variant="primary" disabled>
            New own block
          </Button>
        )
      }
    >
      <LockedNotice />
      {blocks.length === 0 ? (
        <EmptyNote>There are no own blocks yet. Before you make one, look at what “Add block” offers on a page: often there is something that fits.</EmptyNote>
      ) : (
        <ItemList label="Own blocks">
          {blocks.map((block, index) => (
            <Item
              key={block.id}
              title={block.name}
              details={
                <>
                  {block.description && <span className="w-full">{block.description}</span>}
                  <span>{countOf(block.fieldCount, "field")}</span>
                  <UsedOn pages={block.pages} />
                </>
              }
              actions={
                <>
                  <Link id={editorLink(block)} href={`/admin/block-types/${block.id}`} className={buttonClass("secondary", "sm")} aria-label={`Edit “${block.name}”`}>
                    Edit
                  </Link>
                  <DeleteButton label={`Delete “${block.name}”`} disabled={!editingEnabled} onClick={() => void remove(block, index)} />
                </>
              }
            />
          ))}
        </ItemList>
      )}
      {inUse && (
        <Dialog title={`“${inUse.name}” is still in use`} onClose={() => setInUse(null)}>
          <p>
            You find it on <PageLinks pages={inUse.pages} />. Delete it there first: open the page, switch on “Edit” and delete the block. After that you can delete it here.
          </p>
          <div className="dialog__actions">
            <Button onClick={() => setInUse(null)}>Close</Button>
          </div>
        </Dialog>
      )}
    </AdminPage>
  );
}
