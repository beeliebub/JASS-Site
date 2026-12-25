"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { callApi, messageOf } from "@/lib/api-client";
import { defaultBlockData } from "@/lib/block-defaults";
import { defaultDataForFields, type BlockDefinitionFieldLike } from "@/lib/block-field-defaults";
import { BLOCK_TYPE_INFO, type BlockType } from "@/lib/block-types";

export type NewBlock = { type: BlockType | "custom"; blockDefinitionId?: string; data: unknown };

type Definition = { id: string; name: string; description: string | null; fields: BlockDefinitionFieldLike[] };

function Choice({ name, description, onPick, disabled }: { name: string; description?: string; onPick: () => void; disabled: boolean }) {
  return (
    <button type="button" onClick={onPick} aria-disabled={disabled} className="flex flex-col gap-1 border border-border-strong p-3 text-left hover:border-line hover:bg-surface-2 aria-disabled:opacity-60">
      <span className="font-semibold">{name}</span>
      {description && <span className="text-sm text-pretty text-muted">{description}</span>}
    </button>
  );
}

/** Asks what to add. Stays open while it is being added: closing it would not stop that. And when it fails, to say why. */
export function BlockPicker({ onPick, onClose }: { onPick: (block: NewBlock) => Promise<unknown>; onClose: () => void }) {
  const [definitions, setDefinitions] = useState<Definition[]>([]);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    callApi<Definition[]>("/api/block-definitions").then(
      (all) => current && setDefinitions(all),
      () => current && setProblem("Your own blocks could not be loaded. The others still work."),
    );
    return () => {
      current = false;
    };
  }, []);

  const close = () => adding || onClose();

  async function pick(block: NewBlock) {
    if (adding) return;
    setAdding(true);
    setProblem(null);
    try {
      await onPick(block);
      onClose();
    } catch (error) {
      setProblem(messageOf(error));
      setAdding(false);
    }
  }

  return (
    <Dialog title="What do you want to add?" onClose={close} wide>
      {problem && (
        <p role="alert" className="field__error">
          {problem}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(BLOCK_TYPE_INFO) as BlockType[]).map((type) => (
          <Choice key={type} name={BLOCK_TYPE_INFO[type].label} description={BLOCK_TYPE_INFO[type].description} disabled={adding} onPick={() => void pick({ type, data: defaultBlockData[type] })} />
        ))}
      </div>
      {definitions.length > 0 && (
        <>
          <h3 className="text-lg">Your own blocks</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {definitions.map(({ id, name, description, fields }) => (
              <Choice key={id} name={name} description={description ?? undefined} disabled={adding} onPick={() => void pick({ type: "custom", blockDefinitionId: id, data: defaultDataForFields(fields) })} />
            ))}
          </div>
        </>
      )}
      <Button onClick={close} aria-disabled={adding} className="self-end">
        Cancel
      </Button>
    </Dialog>
  );
}
