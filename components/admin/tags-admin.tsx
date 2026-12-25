"use client";

import { useState } from "react";
import { ColorInput } from "@/components/admin/color-input";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { DeleteButton } from "@/components/admin/list-controls";
import { LockedNotice } from "@/components/admin/locked-notice";
import { AdminPage, EmptyNote, Item, ItemList } from "@/components/admin/page-parts";
import { ignoreFailure, useChanges, useSend } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { TagPill } from "@/components/news/tag-pill";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { callApi, saveFields } from "@/lib/api-client";
import { countOf } from "@/lib/format";
import { DEFAULT_TAG_COLOR } from "@/lib/tag-color";

export type TagRow = { id: string; name: string; color: string; postCount: number };

const NEW_TAG = "new-tag";
const renameId = (tag: TagRow | undefined) => (tag ? `rename-${tag.id}` : NEW_TAG);

/** /admin/tags: the tags that news posts can have. */
export function TagsAdmin({ tags: stored }: { tags: TagRow[] }) {
  const [tags, change] = useChanges(stored);
  const { editingEnabled } = useEditMode();
  const send = useSend();
  const confirm = useConfirm();
  const focusAfter = useFocusAfter(tags);
  const [open, setOpen] = useState<"new" | TagRow | null>(null);
  const close = () => setOpen(null);

  const recolor = (tag: TagRow, color: string) =>
    change(
      (list) => list.map((other) => (other.id === tag.id ? { ...other, color } : other)),
      () => saveFields(`/api/tags/${tag.id}`, { color }, tag),
    );

  async function remove(tag: TagRow, index: number) {
    const sure = await confirm({
      title: `Delete the tag “${tag.name}”?`,
      text: "No post uses it. You can bring it back under Admin > Changes.",
      action: "Delete tag",
      danger: true,
    });
    if (!sure) return;
    focusAfter(renameId(tags[index + 1] ?? tags[index - 1]));
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== tag.id),
        () => callApi(`/api/tags/${tag.id}`, { method: "DELETE" }),
        "Deleted",
      ),
    );
  }

  return (
    <AdminPage
      title="Tags"
      intro="News posts can have tags, so that readers find what belongs together. The color is the dot in front of the name. A tag can be deleted once no post uses it."
      action={
        <Button id={NEW_TAG} variant="primary" disabled={!editingEnabled} onClick={() => setOpen("new")}>
          New tag
        </Button>
      }
    >
      <LockedNotice />
      {tags.length === 0 ? (
        <EmptyNote>There are no tags yet. Make one here, or while you write a news post.</EmptyNote>
      ) : (
        <ItemList label="Tags">
          {tags.map((tag, index) => (
            <TagItem key={tag.id} tag={tag} locked={!editingEnabled} onRecolor={(color) => ignoreFailure(recolor(tag, color))} onRename={() => setOpen(tag)} onDelete={() => void remove(tag, index)} />
          ))}
        </ItemList>
      )}

      {open === "new" && (
        <FormDialog title="New tag" action="Create tag" onClose={close} onSave={(fields) => send(callApi("/api/tags", { method: "POST", body: { name: fields.get("name"), color: fields.get("color") } }))}>
          <NameField />
          <TextField label="Color of the dot" name="color" type="color" defaultValue={DEFAULT_TAG_COLOR} className="max-w-24 cursor-pointer p-1" />
        </FormDialog>
      )}
      {open && open !== "new" && (
        <FormDialog title={`Rename “${open.name}”`} action="Save" onClose={close} onSave={(fields) => send(saveFields(`/api/tags/${open.id}`, { name: fields.get("name") }, open))}>
          <NameField name={open.name} hint={open.postCount > 0 ? `Used by ${countOf(open.postCount, "post")}, which will show the new name.` : undefined} />
        </FormDialog>
      )}
    </AdminPage>
  );
}

function NameField({ name, hint }: { name?: string; hint?: string }) {
  return <TextField label="Name" name="name" defaultValue={name} required maxLength={60} autoFocus autoComplete="off" hint={hint} />;
}

function TagItem({ tag, locked, onRecolor, onRename, onDelete }: { tag: TagRow; locked: boolean; onRecolor: (color: string) => void; onRename: () => void; onDelete: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);

  function finishPicking(color: string) {
    if (color !== tag.color) onRecolor(color);
    setPicked(null);
  }

  return (
    <Item
      title={<TagPill tag={{ name: tag.name, color: picked ?? tag.color }} className="items-baseline text-[length:inherit] font-[inherit] wrap-anywhere" />}
      details={tag.postCount > 0 ? `Used by ${countOf(tag.postCount, "post")}` : "Not used"}
      actions={
        <>
          <ColorInput label={`Color of “${tag.name}”`} value={picked ?? tag.color} disabled={locked} onPick={setPicked} onDone={finishPicking} />
          <Button id={renameId(tag)} size="sm" variant="secondary" disabled={locked} onClick={onRename} aria-label={`Rename “${tag.name}”`}>
            Rename
          </Button>
          {/* Without one the room for it stays, so that the other buttons stand in line. */}
          {tag.postCount === 0 ? <DeleteButton label={`Delete “${tag.name}”`} disabled={locked} onClick={onDelete} /> : <span className="hidden w-9 md:block" />}
        </>
      }
    />
  );
}
