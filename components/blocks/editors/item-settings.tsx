"use client";

import { useRef, type ReactNode } from "react";
import { EditableText } from "@/components/admin/editable-text";
import { AddButton, RowControls } from "@/components/admin/list-controls";
import type { ReferenceData } from "@/components/blocks/types";
import { useConfirm } from "@/components/ui/dialog";
import { leadsNowhere } from "@/lib/routes";

type ItemSettingsProps = {
  /** What kind of thing it is, and what it calls itself: "sign", "Rules". */
  what: string;
  name: string;
  /** What disappears together with it. */
  loss?: string;
  index: number;
  count: number;
  canDelete?: boolean;
  onMove: (direction: "up" | "down") => void;
  onDelete: () => void;
  children?: ReactNode;
};

/** The pressed button moves away, disappears with its item or is switched off, so the keyboard needs a new place in the list. */
function focusItem(pressed: Element | null, at: number, find: (item: Element) => HTMLElement | null | undefined) {
  const list = pressed?.closest("li, section, tr, dl > div")?.parentElement;
  const block = list?.closest<HTMLElement>("[tabindex='-1']");
  requestAnimationFrame(() => {
    const items = [...(list?.children ?? [])].filter((child) => child.querySelector(".item-settings"));
    const item = items[Math.min(at, items.length - 1)];
    ((item && find(item)) ?? block)?.focus({ preventScroll: true });
  });
}

/**
 * What can be set for one item of a list, with the buttons to move and delete it. It stands with the item, but on
 * paper of its own: there it is readable whatever color the item has. The item has to be an <li>, a <section>, a row
 * of a table or a pair of a <dl>.
 */
export function ItemSettings({ what, name, loss = "", index, count, canDelete, onMove, onDelete, children }: ItemSettingsProps) {
  const confirm = useConfirm();
  const box = useRef<HTMLDivElement>(null);

  function move(direction: "up" | "down") {
    onMove(direction);
    focusItem(box.current, index + (direction === "up" ? -1 : 1), (item) => {
      const buttons = [...(item.querySelector(".item-settings__buttons")?.querySelectorAll<HTMLButtonElement>("button:enabled") ?? [])];
      return buttons.find(({ ariaLabel }) => ariaLabel?.endsWith(` ${direction}`)) ?? buttons[0];
    });
  }

  async function remove() {
    if (!(await confirm({ title: `Delete the ${what} “${name}”?`, text: `${loss}You can bring it back under Admin > Changes.`, action: "Delete", danger: true }))) return;
    onDelete();
    focusItem(box.current, index, (item) => item.querySelector("button"));
  }

  return (
    <div ref={box} className={children ? "item-settings item-settings--paper" : "item-settings"}>
      {children}
      <div className="item-settings__buttons">
        <RowControls name={name} index={index} count={count} canDelete={canDelete} onMove={move} onDelete={() => void remove()} />
      </div>
    </div>
  );
}

type AddItemProps = {
  what: string;
  count: number;
  /** How many of them fit. */
  most: number;
  onAdd: () => void;
};

/** Adds an item at the end of its list, as long as there is room. It stands in an <li> after the items. */
export function AddItem({ what, count, most, onAdd }: AddItemProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <AddButton
        disabled={count >= most}
        onClick={({ currentTarget }) => {
          onAdd();
          if (count + 1 >= most) focusItem(currentTarget, count, (item) => item.querySelector("button"));
        }}
      >
        Add {what}
      </AddButton>
      {count >= most && (
        <span>
          There is room for {most} {what}s here.
        </span>
      )}
    </div>
  );
}

type LinkSettingProps = {
  value: string;
  /** What leads there, such as "“Rules”". */
  of: string;
  openPages: ReferenceData["openPages"];
  /** What visitors see as long as the page can't be opened. */
  otherwise: string;
  onSave: (next: string) => Promise<unknown>;
  allowEmpty?: boolean;
};

/** Where something leads. A page that is hidden or gone is no mistake while somebody is still writing it, but they should know what visitors get. */
export function LinkSetting({ value, of, openPages, otherwise, onSave, allowEmpty }: LinkSettingProps) {
  const lost = value !== "" && leadsNowhere(value, new Set(openPages.map(({ slug }) => slug)));
  return (
    <TextSetting name="Leads to" value={value} onSave={onSave} label={`link of ${of}`} allowEmpty={allowEmpty} placeholder="nowhere, for example /wiki/land-claims">
      {lost && <p className="basis-full">This page is hidden or doesn’t exist. {otherwise}</p>}
    </TextSetting>
  );
}

type TextSettingProps = {
  /** What stands before the text. */
  name: string;
  value: string;
  onSave: (next: string) => Promise<unknown>;
  /** Read out, and used in messages. */
  label: string;
  allowEmpty?: boolean;
  placeholder: string;
  children?: ReactNode;
};

/** A setting that is typed. */
export function TextSetting({ name, children, ...text }: TextSettingProps) {
  return (
    <div className="text-setting">
      <span className="text-muted">{name}:</span>
      <EditableText wraps {...text} className="text-setting__text" />
      {children}
    </div>
  );
}
