"use client";

import { EditableText } from "@/components/admin/editable-text";
import { AddButton } from "@/components/admin/list-controls";
import { listChanges } from "@/components/admin/list-changes";
import { SettingsBar, ToneSetting } from "@/components/admin/settings";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { ItemSettings } from "@/components/blocks/editors/item-settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { AccordionFrame, OpenQuestion } from "@/components/blocks/views/accordion-view";

const MAX_QUESTIONS = 20;

export function AccordionEditor({ data: { tone = "neutral", items }, onSaveData }: BlockEditorProps<"accordion">) {
  const questions = listChanges<BlockData<"accordion">["items"][number]>((edit, done) => onSaveData((current) => ({ ...current, items: edit(current.items) }), done));
  const keys = useItemKeys(items);
  return (
    <>
      <SettingsBar>
        <ToneSetting label="Color of the signs" value={tone} onSave={(next) => onSaveData((current) => ({ ...current, tone: next }))} />
      </SettingsBar>
      <AccordionFrame
        tone={tone}
        footer={
          <AddButton disabled={items.length >= MAX_QUESTIONS} onClick={() => questions.add({ question: "New question", answer: "The answer." })} className="mt-5">
            Add question
          </AddButton>
        }
      >
        {items.map(({ question, answer }, index) => (
          <OpenQuestion
            key={keys[index]}
            question={<EditableText wraps value={question} onSave={(next) => questions.edit(index, { question: next })} label={`question ${index + 1}`} />}
            answer={<EditableText multiline value={answer} onSave={(next) => questions.edit(index, { answer: next })} label={`answer to “${question}”`} />}
            controls={<ItemSettings what="question" name={question} index={index} count={items.length} onMove={(direction) => questions.move(index, direction)} onDelete={() => questions.remove(index)} />}
          />
        ))}
      </AccordionFrame>
    </>
  );
}
