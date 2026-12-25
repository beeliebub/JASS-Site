"use client";

import { EditableText } from "@/components/admin/editable-text";
import { PlateSetting, SettingsBar, ToneSetting } from "@/components/admin/settings";
import { LinkSetting } from "@/components/blocks/editors/item-settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { BANNER_SIGN, BannerFrame } from "@/components/blocks/views/banner-view";

export function BannerEditor({ data, references: { openPages }, onSaveData }: BlockEditorProps<"ctaBanner">) {
  const { tone = "neutral", heading, body = "", buttonLabel, buttonHref, plate } = data;
  const save = (patch: Partial<BlockData<"ctaBanner">>) => onSaveData((current) => ({ ...current, ...patch }));
  return (
    <>
      <SettingsBar typed>
        <ToneSetting value={tone} onSave={(next) => save({ tone: next })} />
        <PlateSetting value={plate} onSave={(next) => save({ plate: next })} />
        <LinkSetting value={buttonHref} of="the sign" openPages={openPages} otherwise="Visitors don’t get the sign." onSave={(next) => save({ buttonHref: next })} />
      </SettingsBar>
      <BannerFrame
        tone={tone}
        plate={plate}
        heading={<EditableText wraps value={heading} onSave={(next) => save({ heading: next })} label="heading of the banner" />}
        body={<EditableText multiline value={body} onSave={(next) => save({ body: next })} label="text of the banner" allowEmpty placeholder="Text (optional)" />}
        sign={
          <span className={BANNER_SIGN}>
            <span className="board">
              <EditableText wraps value={buttonLabel} onSave={(next) => save({ buttonLabel: next })} label="text on the sign" />
            </span>
          </span>
        }
      />
    </>
  );
}
