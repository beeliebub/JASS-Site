"use client";

import { EditableText } from "@/components/admin/editable-text";
import { PictureSetting, SettingsBar } from "@/components/admin/settings";
import { PictureSizeSettings } from "@/components/blocks/editors/picture-size-settings";
import { Section } from "@/components/blocks/section";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { ImageFrame } from "@/components/blocks/views/image-view";

/** A first description from the name of the file: a picture without any would be refused. */
const nameOf = (file: File | undefined) => file?.name.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " ").trim();

export function ImageEditor({ data, onSaveData }: BlockEditorProps<"image">) {
  const { src, alt, caption = "" } = data;
  const save = (patch: Partial<BlockData<"image">>) => onSaveData((current) => ({ ...current, ...patch }));
  return (
    <>
      <SettingsBar typed>
        <PictureSetting
          label="picture"
          value={src}
          onSave={(next, size, file) =>
            onSaveData((current) => ({ ...current, src: next, alt: next ? current.alt || nameOf(file) || "Picture" : current.alt, naturalWidth: size?.width, naturalHeight: size?.height }))
          }
        />
        {src && <PictureSizeSettings value={data} onSave={save} />}
        {src && (
          <p className="flex min-w-0 basis-full flex-wrap items-baseline gap-2.5 wrap-anywhere">
            <span className="text-muted">Description for people who can’t see it:</span>
            <EditableText wraps value={alt} onSave={(next) => save({ alt: next })} label="description of the picture" />
          </p>
        )}
      </SettingsBar>
      <Section flow>
        {src ? (
          <ImageFrame data={data} caption={<EditableText wraps value={caption} onSave={(next) => save({ caption: next })} label="caption" allowEmpty placeholder="Caption (optional)" />} />
        ) : (
          <p className="text-muted">There is no picture yet, so visitors don’t see this block.</p>
        )}
      </Section>
    </>
  );
}
