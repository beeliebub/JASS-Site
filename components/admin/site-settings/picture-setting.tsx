"use client";

import { useId, useRef, type ReactNode } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { useSetting } from "@/components/admin/site-settings/use-setting";
import { Button } from "@/components/ui/button";
import { FileButton } from "@/components/ui/file-button";
import { IMAGE_TYPES, storePicture } from "@/lib/upload-image";

type PictureSettingProps = {
  setting: "faviconImageId" | "embedImageId";
  /** The id of the chosen picture, or null for the standard one. */
  chosen: string | null;
  /** What it is, inside a sentence: "icon". */
  name: string;
  /** `missing`: an own one is chosen, but its file is no longer on the server. */
  state: "standard" | "own" | "missing";
  hint: ReactNode;
  /** The picture as it is now. */
  children?: ReactNode;
};

/** The site's icon, or the picture for shared links: the standard one, or one that was uploaded. */
export function PictureSetting({ setting, chosen, name, state, hint, children }: PictureSettingProps) {
  const { editingEnabled } = useEditMode();
  const { busy, problem, save } = useSetting({ [setting]: chosen });
  const group = useRef<HTMLDivElement>(null);
  const id = useId();
  const own = state !== "standard";

  async function takeStandard() {
    // The button goes away with the picture it belongs to, so the focus moves on first.
    if (await save({ [setting]: null })) group.current?.querySelector("button")?.focus();
  }

  return (
    <div ref={group} role="group" aria-labelledby={id} className="field max-w-xl">
      <p id={id} className="field__label first-letter:uppercase">
        {name}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <FileButton accept={IMAGE_TYPES.join()} disabled={busy || !editingEnabled} onFiles={([file]) => void save(async () => ({ [setting]: (await storePicture(file)).id }))}>
          {busy ? "One moment…" : own ? `Upload another ${name}` : `Upload your own ${name}`}
        </FileButton>
        {own && (
          <Button variant="secondary" disabled={busy || !editingEnabled} onClick={() => void takeStandard()}>
            Use the standard {name}
          </Button>
        )}
      </div>
      {problem && (
        <p role="alert" className="field__error">
          {problem}
        </p>
      )}
      {state === "missing" && (
        <p className="field__error">
          The file of your {name} is missing on the server, so visitors see the standard {name}. Upload the picture again.
        </p>
      )}
      <p className="field__note">{hint}</p>
    </div>
  );
}
