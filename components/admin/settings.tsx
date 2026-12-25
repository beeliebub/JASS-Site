"use client";

import { useContext, useId, useState, type ChangeEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { EditableText } from "@/components/admin/editable-text";
import { useToast } from "@/components/admin/toast";
import { ignoreFailure } from "@/components/admin/use-changes";
import { SettingsPlaces } from "@/components/blocks/block-shell";
import { Button, buttonClass } from "@/components/ui/button";
import { messageOf } from "@/lib/api-client";
import { TONE_NAMES } from "@/lib/theme-color-names";
import { TONES, type Tone } from "@/lib/themes";
import { IMAGE_TYPES, imageSizeOf, uploadImage, type ImageSize } from "@/lib/upload-image";

export { PlateSetting } from "@/components/admin/plate-setting";

/** Small controls for the settings of a block. Each saves by itself as soon as its value is complete. */

const CONTROL = "control control--small";
const LABEL = "flex items-center gap-2 text-sm font-medium";

/**
 * The settings of a block. They stand in the bar above it, not on it: there they are readable whatever color the block
 * has. Those with something to type in are `typed`, and get a line of their own.
 */
export function SettingsBar({ typed = false, children }: { typed?: boolean; children: ReactNode }) {
  const { beside, below } = useContext(SettingsPlaces);
  const place = typed ? below : beside;
  return place && createPortal(children, place);
}

export function ChoiceSetting<Value extends string>({ label, value, choices, onSave }: { label: string; value: Value; choices: Record<Value, string>; onSave: (next: Value) => Promise<unknown> }) {
  return (
    <label className={LABEL}>
      {label}
      <select value={value} onChange={(event) => ignoreFailure(onSave(event.target.value as Value))} className={CONTROL}>
        {(Object.entries(choices) as [Value, string][]).map(([choice, name]) => (
          <option key={choice} value={choice}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** `plain` says what a block gets without a color of its own. */
export function ToneSetting({ value, onSave, label = "Color", plain = TONE_NAMES.neutral }: { value: Tone; onSave: (next: Tone) => Promise<unknown>; label?: string; plain?: string }) {
  // “Warning” looks like the second color, so it is only offered where it was chosen before.
  const choices = Object.fromEntries(TONES.filter((tone) => tone !== "warning" || tone === value).map((tone) => [tone, tone === "neutral" ? plain : TONE_NAMES[tone]])) as Record<Tone, string>;
  return <ChoiceSetting label={label} value={value} choices={choices} onSave={onSave} />;
}

export function SwitchSetting({ label, value, onSave }: { label: string; value: boolean; onSave: (next: boolean) => Promise<unknown> }) {
  return (
    <label className={`${LABEL} min-h-9 pointer-coarse:min-h-11`}>
      <input type="checkbox" checked={value} onChange={(event) => ignoreFailure(onSave(event.target.checked))} className="size-4.5 accent-primary" />
      {label}
    </label>
  );
}

type NumberSettingProps = {
  label: string;
  value: number | null | undefined;
  min?: number;
  max?: number;
  /** What an empty field means, such as "all". Without it the field can't be emptied. */
  empty?: string;
  onSave: (next: number | null) => Promise<unknown>;
};

/** Saves when the field is left or Enter is pressed, and only if the number is another one. */
export function NumberSetting({ label, value, min, max, empty, onSave }: NumberSettingProps) {
  const stored = value ?? null;
  const [typed, setTyped] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  function commit() {
    if (typed === null) return;
    const text = typed.trim();
    const number = text === "" ? null : Number(text);
    setTyped(null);
    setFailed(false);
    if (number === null ? empty === undefined : !Number.isFinite(number)) return;
    const next = number === null ? null : Math.min(Math.max(number, min ?? number), max ?? number);
    if (next === stored) return;
    // What was typed stays there, and leaving the field once more sends it again.
    onSave(next).catch(() => {
      setTyped((newer) => newer ?? text);
      setFailed(true);
    });
  }

  return (
    <label className={LABEL}>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        placeholder={empty}
        value={typed ?? (stored === null ? "" : String(stored))}
        aria-invalid={failed || undefined}
        onChange={(event) => setTyped(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key !== "Escape") return;
          setTyped(null);
          setFailed(false);
        }}
        className={`${CONTROL} w-24 tabular-nums`}
      />
    </label>
  );
}

type PictureSettingProps = {
  /** What the picture is for, such as "picture of this card". */
  label: string;
  value: string;
  onSave: (src: string, size: ImageSize | undefined, file?: File) => Promise<unknown>;
  required?: boolean;
};

/** Upload a picture, or give the address of one. */
export function PictureSetting({ label, value, onSave, required }: PictureSettingProps) {
  const { showError } = useToast();
  const input = useId();
  const [uploading, setUploading] = useState(false);

  const choose = async (src: string, file?: File) => onSave(src, src ? await imageSizeOf(src) : undefined, file);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const src = await uploadImage(file);
      ignoreFailure(choose(src, file));
    } catch (error) {
      showError(messageOf(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <label
        htmlFor={input}
        className={`${buttonClass("secondary", "sm")} has-focus-visible:outline-3 has-focus-visible:outline-offset-3`}
      >
        {uploading ? "Uploading…" : value ? "Replace picture" : "Upload picture"}
        <input id={input} type="file" accept={IMAGE_TYPES.join(",")} aria-disabled={uploading} onClick={(event) => uploading && event.preventDefault()} onChange={(event) => void upload(event)} aria-label={`Upload ${label}`} className="sr-only" />
      </label>
      <span className="text-setting min-w-60 basis-60 break-all">
        <span className="text-muted">or its address:</span>
        <EditableText wraps value={value} onSave={(src) => choose(src)} label={`address of the ${label}`} allowEmpty={!required} placeholder="https://…" className="text-setting__text" />
      </span>
      {value && !required && (
        <Button size="sm" onClick={() => ignoreFailure(choose(""))}>
          Remove picture
        </Button>
      )}
    </div>
  );
}
