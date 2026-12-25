"use client";

import { MarkdownField } from "@/components/admin/markdown-field";
import { Section } from "@/components/blocks/section";
import type { BlockEditorProps } from "@/components/blocks/types";
import { Markdown } from "@/components/markdown";
import { MAX_MARKDOWN } from "@/lib/text-limits";

export function TextEditor({ id, data, references: { openPages, titleBlock }, onSaveData }: BlockEditorProps<"richText">) {
  return (
    <Section flow>
      <MarkdownField
        id={id}
        label="text"
        value={data.markdown}
        max={MAX_MARKDOWN}
        onSave={(markdown) => onSaveData({ markdown })}
        preview={(markdown) => (
          <Markdown pages={openPages} titled={titleBlock !== id} showMissingLinks>
            {markdown}
          </Markdown>
        )}
      />
    </Section>
  );
}
