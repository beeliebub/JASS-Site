"use client";

import { EditableText } from "@/components/admin/editable-text";
import { ChoiceSetting, SettingsBar } from "@/components/admin/settings";
import type { BlockEditorProps } from "@/components/blocks/types";
import { CalloutFrame, NOTICE_KINDS } from "@/components/blocks/views/callout-view";
import type { Tone } from "@/lib/themes";

const KINDS = Object.fromEntries(Object.entries(NOTICE_KINDS).map(([tone, { name }]) => [tone, name])) as Record<Tone, string>;

export function CalloutEditor({ data: { variant, body }, onSaveData }: BlockEditorProps<"callout">) {
  return (
    <>
      <SettingsBar>
        <ChoiceSetting label="Kind of notice" choices={KINDS} value={variant} onSave={(next) => onSaveData((current) => ({ ...current, variant: next }))} />
      </SettingsBar>
      <CalloutFrame tone={variant}>
        <EditableText multiline value={body} onSave={(next) => onSaveData((current) => ({ ...current, body: next }))} label="text of the notice" />
      </CalloutFrame>
    </>
  );
}
