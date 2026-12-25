"use client";

import { createContext, useState, type ReactNode } from "react";
import { AddButton, RowControls } from "@/components/admin/list-controls";

/** The id of a block's frame in edit mode, to jump to it. */
export const blockAnchor = (blockId: string) => `edit-${blockId}`;

/** Where in the bar above a block its settings go: beside its name, or on a line of their own. */
export const SettingsPlaces = createContext<{ beside: HTMLElement | null; below: HTMLElement | null }>({ beside: null, below: null });

/**
 * The frame around a block in edit mode, with a bar that holds its settings and the buttons to move, delete and add.
 * The bar stands above the block instead of floating over it: it needs no mouse to appear, and covers nothing.
 */
export function BlockShell({
  id,
  label,
  index,
  count,
  onMove,
  onDelete,
  onAddBelow,
  children,
}: {
  id: string;
  label: string;
  index: number;
  count: number;
  onMove: (direction: "up" | "down") => void;
  onDelete: () => void;
  onAddBelow: () => void;
  children: ReactNode;
}) {
  const [beside, setBeside] = useState<HTMLElement | null>(null);
  const [below, setBelow] = useState<HTMLElement | null>(null);
  return (
    <section id={blockAnchor(id)} tabIndex={-1} aria-label={`${label}, block`} className="scroll-mt-24 focus-visible:-outline-offset-3">
      <div className="block-bar">
        <div className="wrap">
          <strong>{label}</strong>
          <div ref={setBeside} className="block-bar__settings" />
          <div className="block-bar__buttons">
            <RowControls name={label} index={index} count={count} onMove={onMove} onDelete={onDelete} />
            <AddButton size="sm" onClick={onAddBelow} className="max-md:min-w-9 max-md:px-0 pointer-coarse:max-md:min-w-11">
              <span className="max-md:sr-only">Add below</span>
            </AddButton>
          </div>
          <div ref={setBelow} className="block-bar__settings block-bar__settings--below" />
        </div>
      </div>
      <SettingsPlaces value={{ beside, below }}>{children}</SettingsPlaces>
    </section>
  );
}
