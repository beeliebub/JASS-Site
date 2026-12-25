"use client";

import { EditableText } from "@/components/admin/editable-text";
import { AddButton } from "@/components/admin/list-controls";
import { listChanges } from "@/components/admin/list-changes";
import { PictureSetting, PlateSetting, SettingsBar } from "@/components/admin/settings";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { ItemSettings } from "@/components/blocks/editors/item-settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { InfoboxFrame, InfoboxPicture } from "@/components/blocks/views/infobox-view";
import { Plate } from "@/components/plates/plate";

const MAX_FACTS = 20;

export function InfoboxEditor({ id, data: { title, image, plate, rows }, onSaveData }: BlockEditorProps<"infobox">) {
  const save = (patch: Partial<BlockData<"infobox">>) => onSaveData((current) => ({ ...current, ...patch }));
  const facts = listChanges<BlockData<"infobox">["rows"][number]>((edit, done) => onSaveData((current) => ({ ...current, rows: edit(current.rows) }), done));
  const keys = useItemKeys(rows);
  return (
    <>
      <SettingsBar typed>
        {/* An uploaded picture takes the place of the drawing. */}
        {!image && <PlateSetting value={plate} onSave={(next) => save({ plate: next })} />}
        <PictureSetting label="picture of this box" value={image ?? ""} onSave={(src) => save({ image: src || undefined })} />
      </SettingsBar>
      <InfoboxFrame
        id={id}
        title={<EditableText wraps value={title} onSave={(next) => save({ title: next })} label="title of the box" />}
        picture={image ? <InfoboxPicture src={image} /> : plate && <Plate name={plate} />}
        rows={rows.map(({ label, value }, index) => ({
          key: keys[index],
          label: <EditableText wraps value={label} onSave={(next) => facts.edit(index, { label: next })} label={`name of fact ${index + 1}`} />,
          value: <EditableText multiline value={value} onSave={(next) => facts.edit(index, { value: next })} label={`value of “${label}”`} />,
          controls: <ItemSettings what="fact" name={label} index={index} count={rows.length} onMove={(direction) => facts.move(index, direction)} onDelete={() => facts.remove(index)} />,
        }))}
        footer={
          <AddButton disabled={rows.length >= MAX_FACTS} onClick={() => facts.add({ label: "New fact", value: "Value" })} className="m-4">
            Add fact
          </AddButton>
        }
      />
    </>
  );
}
