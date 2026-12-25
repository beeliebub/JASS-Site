"use client";

import { useState } from "react";
import { ColorInput } from "@/components/admin/color-input";
import { ignoreFailure } from "@/components/admin/use-changes";
import { Button } from "@/components/ui/button";

type ColorSettingProps = { label: string; value: string; required: boolean; onSave: (next: string) => Promise<unknown> };

/** A color of a block. Every shade the pointer passes is shown; the one that is chosen in the end is stored, once. */
export function ColorSetting({ label, value, required, onSave }: ColorSettingProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const shown = picked ?? value;

  function store(color: string) {
    // Unless somebody has gone on picking in the meantime.
    const done = () => setPicked((current) => (current === color ? null : current));
    if (color === value) done();
    else onSave(color).then(done, done);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="flex items-center gap-2 font-medium">
        {label}
        <ColorInput label={label} value={shown || "#808080"} onPick={setPicked} onDone={store} />
        <span className="font-mono font-normal">{shown || "none"}</span>
      </span>
      {value && !required && (
        <Button size="sm" onClick={() => ignoreFailure(onSave(""))}>
          Remove color
        </Button>
      )}
    </div>
  );
}
