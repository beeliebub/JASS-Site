"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { AddButton } from "@/components/admin/list-controls";
import { ignoreFailure, useChanges, useSend } from "@/components/admin/use-changes";
import { useRevisions } from "@/components/admin/use-revisions";
import { blockEditors } from "@/components/blocks/block-editors";
import { BlockPicker, type NewBlock } from "@/components/blocks/block-picker";
import { blockAnchor, BlockShell } from "@/components/blocks/block-shell";
import { CustomEditor } from "@/components/blocks/editors/custom-editor";
import type { ClientBlock, ReferenceData, SaveData } from "@/components/blocks/types";
import { Button, buttonClass } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { callApi } from "@/lib/api-client";
import { BLOCK_TYPE_INFO } from "@/lib/block-types";
import { moveInList } from "@/lib/move-in-list";

type AnyEditor = ComponentType<{ id: string; data: unknown; references: ReferenceData; onSaveData: SaveData<unknown> }>;

function BlockEditor({ block, references, onSaveData }: { block: ClientBlock; references: ReferenceData; onSaveData: SaveData<unknown> }) {
  const { id, type, data } = block;
  if (type === "custom") {
    const definition = references.definitions[block.blockDefinitionId ?? ""];
    return definition && <CustomEditor id={id} definition={definition} data={data as Record<string, unknown>} renderedHtml={block.renderedHtml} onSaveData={onSaveData as SaveData<Record<string, unknown>>} />;
  }
  // Each editor knows the data of its own type; a list of mixed blocks can't say so to the compiler.
  const Editor = blockEditors[type] as unknown as AnyEditor;
  return <Editor id={id} data={data} references={references} onSaveData={onSaveData} />;
}

type EditedPage = { pageId: string; blocks: ClientBlock[]; references: ReferenceData };

/** What admins get on a page besides the finished page itself, which comes as `children`. */
export default function AdminLayer({ editMode, published, children, ...page }: EditedPage & { editMode: boolean; published: boolean; children: ReactNode }) {
  return (
    <>
      {!published && <PublishButton pageId={page.pageId} />}
      {editMode ? <PageBlocks {...page} /> : children}
    </>
  );
}

const subscribeToNothing = () => () => undefined;

/** Joins the line above a hidden page. That comes from the server (components/pages/site-page.tsx), where a button would become part of what every visitor downloads. */
function PublishButton({ pageId }: { pageId: string }) {
  const line = useSyncExternalStore(subscribeToNothing, () => document.getElementById("hidden-page"), () => null);
  const [published, change] = useChanges(false);
  const pressed = useRef(false);
  // The line goes away with the button on it. The keyboard goes on at the switch for edit mode, which is what most people press next.
  useEffect(
    () => () => {
      if (pressed.current && document.activeElement === document.body) document.querySelector<HTMLElement>("header [role='switch']")?.focus({ preventScroll: true });
    },
    [],
  );
  function publish() {
    pressed.current = true;
    ignoreFailure(change(() => true, () => callApi(`/api/pages/${pageId}`, { method: "PUT", body: { published: true } }), "Published. Everybody can see this page now."));
  }
  return (
    line &&
    createPortal(
      <Button size="sm" variant="primary" disabled={published} onClick={publish}>
        Publish
      </Button>,
      line,
    )
  );
}

/** A page in edit mode: every block with its editor, controls to move and delete it, and a picker for new ones. */
function PageBlocks({ pageId, blocks: storedBlocks, references }: EditedPage) {
  const confirm = useConfirm();
  const [blocks, change] = useChanges(storedBlocks);
  const send = useSend();
  const saveRevision = useRevisions();
  /** Where the picker is open: behind this block, or at the end of the page. */
  const [addingBehind, setAddingBehind] = useState<{ id?: string } | null>(null);
  const jumpTo = useRef<string | null>(null);

  // A new block appears only with the reloaded page, long after the request for it has ended.
  useEffect(() => {
    const element = jumpTo.current && document.getElementById(blockAnchor(jumpTo.current));
    if (!element) return;
    jumpTo.current = null;
    element.scrollIntoView({ block: "center" });
    element.focus({ preventScroll: true });
  }, [blocks]);

  const labelOf = (block: ClientBlock) =>
    block.type === "custom" ? (references.definitions[block.blockDefinitionId ?? ""]?.name ?? "Own block") : BLOCK_TYPE_INFO[block.type].label;

  const saveData = (id: string, data: unknown, done?: string) =>
    change(
      (list) => list.map((block) => (block.id === id ? { ...block, data: typeof data === "function" ? data(block.data) : data } : block)),
      async (list) => {
        const changed = list.find((block) => block.id === id);
        if (changed) await saveRevision(changed, (basedOn) => callApi<{ revision: string }>(`/api/blocks/${id}`, { method: "PUT", body: { data: changed.data, basedOn } }));
      },
      done,
    );

  const move = (id: string, direction: "up" | "down") =>
    ignoreFailure(change((list) => moveInList(list, id, direction), () => callApi(`/api/blocks/${id}`, { method: "PUT", body: { move: direction } })));

  /** Counted if there are several of a kind, or their buttons would all be called the same. */
  const names = blocks.map((block) => {
    const alike = blocks.filter((other) => labelOf(other) === labelOf(block));
    return alike.length > 1 ? `${labelOf(block)} ${alike.indexOf(block) + 1}` : labelOf(block);
  });

  async function remove(block: ClientBlock, index: number) {
    const label = names[index];
    if (!(await confirm({ title: `Delete “${label}”?`, text: "Everything in this block disappears from the page. You can bring it back under Admin > Changes.", action: "Delete", danger: true }))) return;
    const neighbor = blocks[index + 1] ?? blocks[index - 1];
    ignoreFailure(change((list) => list.filter(({ id }) => id !== block.id), () => callApi(`/api/blocks/${block.id}`, { method: "DELETE" }), "Deleted"));
    // The button that was pressed is gone with the block. Without a new place the focus would start at the top again.
    if (neighbor) requestAnimationFrame(() => document.getElementById(blockAnchor(neighbor.id))?.focus({ preventScroll: true }));
  }

  async function add(block: NewBlock) {
    const behind = addingBehind?.id;
    const { id } = await send(callApi<{ id: string }>("/api/blocks", { method: "POST", body: { pageId, ...block, ...(behind ? { behind } : {}) } }));
    jumpTo.current = id;
  }

  return (
    <div className="flex flex-col">
      {/* What doesn't stand on the page itself. Many look for it here, above all for the title of an article. */}
      <div className="block-bar border-b-0">
        <div className="wrap">
          <strong>This page</strong>
          <Link href={`/admin/pages?settings=${pageId}`} prefetch={false} className={`${buttonClass("secondary", "sm")} ml-auto`}>
            Title, address and theme
          </Link>
        </div>
      </div>
      {blocks.map((block, index) => (
        <BlockShell
          key={block.id}
          id={block.id}
          label={names[index]}
          index={index}
          count={blocks.length}
          onMove={(direction) => move(block.id, direction)}
          onDelete={() => void remove(block, index)}
          onAddBelow={() => setAddingBehind({ id: block.id })}
        >
          <BlockEditor block={block} references={references} onSaveData={(next, done) => saveData(block.id, next, done)} />
        </BlockShell>
      ))}
      <div className="mt-16 border-t border-border-strong bg-surface-2">
        <div className="wrap py-6">
          <AddButton onClick={() => setAddingBehind({})}>Add block</AddButton>
        </div>
      </div>
      {addingBehind && <BlockPicker onPick={add} onClose={() => setAddingBehind(null)} />}
    </div>
  );
}
