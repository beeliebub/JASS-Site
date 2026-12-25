"use client";

import { EditableText } from "@/components/admin/editable-text";
import { PlateSetting, SettingsBar, ToneSetting } from "@/components/admin/settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { PageHeaderFrame } from "@/components/blocks/views/page-header-view";

export function PageHeaderEditor({ data, references, onSaveData }: BlockEditorProps<"pageHeader">) {
  const { tone = "neutral", eyebrow = "", heading, description = "", plate } = data;
  const save = (patch: Partial<BlockData<"pageHeader">>) => onSaveData((current) => ({ ...current, ...patch }));
  return (
    <>
      <SettingsBar>
        <ToneSetting value={tone} onSave={(next) => save({ tone: next })} />
        <PlateSetting value={plate} onSave={(next) => save({ plate: next })} />
      </SettingsBar>
      {/* The drawing stands over the lower edge. Here the bar of the next block follows, and it must stay free. */}
      <div className={plate && tone !== "neutral" ? "pb-14" : ""}>
        <PageHeaderFrame
          tone={tone}
          above={references.pagesAbove}
          plate={plate}
          eyebrow={<EditableText wraps value={eyebrow} onSave={(next) => save({ eyebrow: next })} label="small line above the title" allowEmpty placeholder="Small line above the title (optional)" />}
          heading={heading}
          headingField={<EditableText wraps value={heading} onSave={(next) => save({ heading: next })} label="page title" />}
          description={<EditableText multiline value={description} onSave={(next) => save({ description: next })} label="introduction" allowEmpty placeholder="Introduction (optional)" />}
        />
      </div>
    </>
  );
}
