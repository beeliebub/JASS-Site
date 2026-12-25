"use client";

import { EditableText } from "@/components/admin/editable-text";
import { listChanges } from "@/components/admin/list-changes";
import { ChoiceSetting, PictureSetting, PlateSetting, SettingsBar, ToneSetting } from "@/components/admin/settings";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { AddItem, ItemSettings, LinkSetting } from "@/components/blocks/editors/item-settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { SignBoard, signClass, Signpost, signTone, type SignData } from "@/components/blocks/views/link-grid-view";

const PARTS = { center: "The middle", top: "The top", bottom: "The bottom", left: "The left", right: "The right" };
const POSITIONS: Record<keyof typeof PARTS, { x: number; y: number }> = { center: { x: 50, y: 50 }, top: { x: 50, y: 0 }, bottom: { x: 50, y: 100 }, left: { x: 0, y: 50 }, right: { x: 100, y: 50 } };

/** The part of a picture that shows when it is cut to a square. */
function partOf({ objectPosition }: SignData): keyof typeof PARTS {
  if (!objectPosition) return "center";
  const distance = (part: keyof typeof PARTS) => Math.hypot(POSITIONS[part].x - objectPosition.x, POSITIONS[part].y - objectPosition.y);
  return (Object.keys(PARTS) as (keyof typeof PARTS)[]).reduce((nearest, part) => (distance(part) < distance(nearest) ? part : nearest));
}

export function LinkGridEditor({ data: { heading = "", tone = "neutral", plate, links }, references: { tones, openPages }, onSaveData }: BlockEditorProps<"linkGrid">) {
  const save = (patch: Partial<BlockData<"linkGrid">>) => onSaveData((current) => ({ ...current, ...patch }));
  const keys = useItemKeys(links);
  const signs = listChanges<SignData>((edit, done) => onSaveData((current) => ({ ...current, links: edit(current.links) }), done));
  return (
    <>
      <SettingsBar>
        <ToneSetting value={tone} plain="Of the page each sign leads to" onSave={(next) => save({ tone: next })} />
        <PlateSetting value={plate} onSave={(next) => save({ plate: next })} />
      </SettingsBar>
      <Signpost
        heading={<EditableText wraps value={heading} onSave={(next) => save({ heading: next || undefined })} label="heading beside the signs" allowEmpty placeholder="Heading (optional)" />}
        plate={plate}
        titles={links.map(({ title }) => title)}
      >
        {links.map((link, index) => (
          <li key={keys[index]}>
            <div className={signClass(signTone(link.href, tone, tones))}>
              <SignBoard
                image={link.image}
                objectPosition={link.objectPosition}
                title={<EditableText wraps value={link.title} onSave={(title) => signs.edit(index, { title })} label={`title of sign ${index + 1}`} />}
                description={<EditableText multiline value={link.description} onSave={(description) => signs.edit(index, { description })} label={`text of “${link.title}”`} />}
              />
            </div>
            <ItemSettings what="sign" name={link.title} index={index} count={links.length} onMove={(direction) => signs.move(index, direction)} onDelete={() => signs.remove(index)}>
              <LinkSetting value={link.href} of={`“${link.title}”`} openPages={openPages} otherwise="Visitors don’t get this sign." onSave={(href) => signs.edit(index, { href })} />
              <PictureSetting label={`picture of “${link.title}”`} value={link.image ?? ""} onSave={(src) => signs.edit(index, { image: src || undefined })} />
              {link.image && <ChoiceSetting label="Shows" value={partOf(link)} choices={PARTS} onSave={(part) => signs.edit(index, { objectPosition: part === "center" ? null : POSITIONS[part] })} />}
            </ItemSettings>
          </li>
        ))}
        <li className="relative bg-background">
          <AddItem what="sign" count={links.length} most={20} onAdd={() => signs.add({ href: "/", title: "New sign", description: "Say where this leads." })} />
        </li>
      </Signpost>
    </>
  );
}
