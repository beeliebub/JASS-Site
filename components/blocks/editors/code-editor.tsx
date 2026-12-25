"use client";

import { useRef, useState, type MouseEvent } from "react";
import { EditableText } from "@/components/admin/editable-text";
import { ignoreFailure } from "@/components/admin/use-changes";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Section } from "@/components/blocks/section";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { CodeFrame } from "@/components/blocks/views/code-view";
import { Button } from "@/components/ui/button";

export function CodeEditor({ data: { code, language = "", caption = "" }, onSaveData }: BlockEditorProps<"code">) {
  const [typed, setTyped] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const save = (patch: Partial<BlockData<"code">>) => onSaveData((current) => ({ ...current, ...patch }));
  const unsaved = typed !== null && typed !== code;
  useLeaveQuestion(unsaved);

  // Both buttons go away as soon as they are pressed. After a key the field takes the focus back; after a tap it would
  // only bring up the letters of a phone again.
  const backToField = ({ detail }: MouseEvent) => {
    if (detail === 0) field.current?.focus();
  };

  function saveTyped() {
    // Whoever types on while it is being stored keeps what they typed.
    ignoreFailure(save({ code: typed ?? code }).then(() => setTyped((now) => (now === typed ? null : now))));
  }

  return (
    <Section flow>
      <CodeFrame
        caption={
          <span className="flex flex-wrap gap-x-5 gap-y-3">
            <b>
              <EditableText wraps value={language} onSave={(next) => save({ language: next })} label="name of the file or program" allowEmpty placeholder="File or program (optional)" />
            </b>
            <EditableText wraps value={caption} onSave={(next) => save({ caption: next })} label="caption" allowEmpty placeholder="Caption (optional)" className="min-w-[min(100%,12rem)] flex-1" />
          </span>
        }
      >
        <textarea ref={field} aria-label="Text to copy" spellCheck={false} rows={3} value={typed ?? code} onChange={(event) => setTyped(event.target.value)} />
      </CodeFrame>
      {unsaved && (
        <div className="mt-3 flex gap-2">
          <Button
            variant="primary"
            disabled={!typed.trim()}
            onClick={(event) => {
              backToField(event);
              saveTyped();
            }}
          >
            Save
          </Button>
          <Button
            onClick={(event) => {
              backToField(event);
              setTyped(null);
            }}
          >
            Discard
          </Button>
        </div>
      )}
    </Section>
  );
}
