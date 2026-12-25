"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { keepInPlace } from "@/components/admin/keep-in-place";
import { buttonClass, type ButtonSize } from "@/components/ui/button";

type ControlProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Says what the button does and to what, such as "Move “Trading” up". */
  label?: string;
};

const FRAME = "btn btn--quiet btn--small";

function IconButton({ label, className = "", children, ...rest }: ControlProps & { children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} className={`${FRAME} btn--icon ${className}`} {...rest}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

function MoveButton({ onClick, ...rest }: ControlProps & { children: ReactNode }) {
  return (
    <IconButton
      onClick={(event) => {
        keepInPlace(event.currentTarget);
        onClick?.(event);
      }}
      {...rest}
    />
  );
}

export function MoveUpButton({ label = "Move up", ...rest }: ControlProps) {
  return (
    <MoveButton label={label} {...rest}>
      <path d="M2.5 9L7 4.5L11.5 9" />
    </MoveButton>
  );
}

export function MoveDownButton({ label = "Move down", ...rest }: ControlProps) {
  return (
    <MoveButton label={label} {...rest}>
      <path d="M2.5 5L7 9.5L11.5 5" />
    </MoveButton>
  );
}

export function DeleteButton({ label = "Delete", ...rest }: ControlProps) {
  return (
    <IconButton label={label} className="enabled:hover:bg-danger enabled:hover:text-on-danger" {...rest}>
      <path d="M1.5 3.5h11M5 3.5v-2h4v2M3 3.5l.6 9h6.8l.6-9M5.75 6v4M8.25 6v4" />
    </IconButton>
  );
}

/** Everything that is needed to move and delete one item of a list. `name` is what the item calls itself. */
export function RowControls({ name, index, count, onMove, onDelete, canDelete = true, disabled = false }: { name: string; index: number; count: number; onMove: (direction: "up" | "down") => void; onDelete: () => void; canDelete?: boolean; disabled?: boolean }) {
  const buttons = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // At the end of the list the arrow that brought the item there is switched off. The other one takes over the focus, which would be lost.
  useEffect(() => {
    if (moved.current && (index === 0 || index === count - 1)) buttons.current?.querySelector<HTMLButtonElement>("button:enabled")?.focus({ preventScroll: true });
    moved.current = false;
  }, [index, count]);

  function move(direction: "up" | "down") {
    moved.current = true;
    onMove(direction);
  }

  return (
    <div ref={buttons} className="flex shrink-0 items-start gap-1">
      <MoveUpButton label={`Move “${name}” up`} disabled={disabled || index === 0} onClick={() => move("up")} />
      <MoveDownButton label={`Move “${name}” down`} disabled={disabled || index === count - 1} onClick={() => move("down")} />
      <DeleteButton label={`Delete “${name}”`} disabled={disabled || !canDelete} onClick={onDelete} />
    </div>
  );
}

export function AddButton({ children, size = "md", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { size?: ButtonSize }) {
  return (
    <button type="button" className={`${buttonClass("secondary", size)} w-fit ${className}`} {...rest}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M7 2v10M2 7h10" />
      </svg>
      {children}
    </button>
  );
}
