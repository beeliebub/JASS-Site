"use client";

import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";

type FileButtonProps = {
  children: ReactNode;
  /** What the file picker offers, such as ".zip". It can be switched to other files, so what comes back still has to be checked. */
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  variant?: ButtonVariant;
  onFiles: (files: File[]) => void;
};

/** Opens the device's file picker. */
export function FileButton({ children, accept, multiple, disabled, variant, onFiles }: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant={variant} disabled={disabled} onClick={() => input.current?.click()}>
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        disabled={disabled}
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // Without this, choosing the same file again would not count as a change.
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
    </>
  );
}

/** The same in a field that files can also be dragged to. `hint` says which files work. */
export function FileDrop({ hint, ...button }: FileButtonProps & { hint: ReactNode }) {
  const [over, setOver] = useState(false);

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    const files = [...event.dataTransfer.files];
    if (!button.disabled && files.length > 0) button.onFiles(button.multiple ? files : files.slice(0, 1));
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={drop}
      className={`flex flex-wrap items-center gap-x-5 gap-y-3 border-2 border-dashed p-5 ${over && !button.disabled ? "border-foreground bg-surface-2" : "border-border-strong bg-surface"}`}
    >
      <FileButton {...button} />
      <p className="min-w-0 flex-1 basis-52 text-sm text-muted">
        <span className="pointer-coarse:hidden">Or drag {button.multiple ? "them" : "it"} here. </span>
        {hint}
      </p>
    </div>
  );
}
