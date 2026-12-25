"use client";

import { useState } from "react";
import type { Feature } from "@/app/generated/prisma/client";
import { EditableText } from "@/components/admin/editable-text";
import { AddButton } from "@/components/admin/list-controls";
import { PlateSetting, SettingsBar, SwitchSetting, ToneSetting } from "@/components/admin/settings";
import { ignoreFailure, useChanges, useSend } from "@/components/admin/use-changes";
import { ItemSettings, LinkSetting } from "@/components/blocks/editors/item-settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { EntryGrid } from "@/components/blocks/views/feature-grid-view";
import { FeatureCard } from "@/components/features/feature-card";
import { Plate } from "@/components/plates/plate";
import { TextAreaField, TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { callApi, saveFields } from "@/lib/api-client";
import { moveInList } from "@/lib/move-in-list";
import { plateFor, type PlateName } from "@/lib/plates/names";
import { cardAnchor } from "@/lib/wiki-entries";

export function FeatureGridEditor({ id: blockId, data, references: { features, firstNumbers, openPages }, onSaveData }: BlockEditorProps<"featureGrid">) {
  const send = useSend();
  const [entries, change] = useChanges(features[blockId] ?? []);
  const [adding, setAdding] = useState(false);
  const tone = data.tone ?? "neutral";
  const saveBlock = (patch: Partial<BlockData<"featureGrid">>) => onSaveData((current) => ({ ...current, ...patch }));

  const save = (card: Feature, patch: Partial<Feature>) =>
    change((list) => list.map((entry) => (entry.id === card.id ? { ...entry, ...patch } : entry)), () => saveFields(`/api/features/${card.id}`, patch, card));

  const move = (id: string, direction: "up" | "down") =>
    ignoreFailure(change((list) => moveInList(list, id, direction), () => callApi(`/api/features/${id}`, { method: "PUT", body: { move: direction } })));

  const remove = (id: string) => ignoreFailure(change((list) => list.filter((entry) => entry.id !== id), () => callApi(`/api/features/${id}`, { method: "DELETE" }), "Deleted"));

  const numbered = entries.map((entry, index) => ({ ...entry, anchor: cardAnchor(entry), number: firstNumbers[blockId] + index }));

  return (
    <>
      <SettingsBar>
        <ToneSetting value={tone} onSave={(next) => saveBlock({ tone: next })} />
      </SettingsBar>
      <EntryGrid
        heading={<EditableText wraps value={data.heading ?? ""} onSave={(heading) => saveBlock({ heading })} label="heading beside the entries" allowEmpty placeholder="Heading (optional)" />}
        tone={tone}
        // Without the articles, so that a click leads to the entry somebody wants to edit.
        index={numbered.map(({ anchor, number, title }) => ({ id: anchor, number, title }))}
        footer={
          <AddButton onClick={() => setAdding(true)} className="mt-4">
            Add entry
          </AddButton>
        }
      >
        {numbered.map(({ id, anchor, number, icon, eyebrow, title, description, href, accent }, index) => (
          <FeatureCard
            key={id}
            id={anchor}
            number={number}
            plate={plateFor(icon)}
            heading="h3"
            accent={accent}
            kind={<EditableText wraps value={eyebrow} onSave={(next) => save(entries[index], { eyebrow: next })} label={`kind of “${title}”`} allowEmpty placeholder="Kind (optional)" />}
            title={<EditableText wraps value={title} onSave={(next) => save(entries[index], { title: next })} label={`title of entry ${number}`} />}
            description={<EditableText multiline value={description} onSave={(next) => save(entries[index], { description: next })} label={`text of “${title}”`} />}
            controls={
              <ItemSettings what="entry" name={title} index={index} count={entries.length} onMove={(direction) => move(id, direction)} onDelete={() => remove(id)}>
                <LinkSetting value={href ?? ""} of={`“${title}”`} openPages={openPages} otherwise="Until then the title isn’t a link." onSave={(next) => save(entries[index], { href: next || null })} allowEmpty />
                <PlateSetting required value={plateFor(icon)} onSave={(next) => save(entries[index], { icon: next })} />
                <SwitchSetting label="Highlight" value={accent} onSave={(next) => save(entries[index], { accent: next })} />
              </ItemSettings>
            }
          />
        ))}
      </EntryGrid>
      {adding && <NewEntry onClose={() => setAdding(false)} onSave={(entry) => send(callApi("/api/features", { method: "POST", body: { blockId, ...entry } }))} />}
    </>
  );
}

type NewEntryData = Pick<Feature, "title" | "description" | "eyebrow" | "icon" | "href">;

function NewEntry({ onClose, onSave }: { onClose: () => void; onSave: (entry: NewEntryData) => Promise<unknown> }) {
  const [plate, setPlate] = useState<PlateName>("help");
  return (
    <FormDialog
      title="New entry"
      action="Add entry"
      onClose={onClose}
      onSave={(fields) => {
        const text = (name: string) => String(fields.get(name) ?? "").trim();
        return onSave({ title: text("title"), description: text("description"), eyebrow: text("eyebrow"), icon: plate, href: text("href") || null });
      }}
    >
      <TextField label="Title" name="title" required autoFocus />
      <TextAreaField label="Text" name="description" required rows={3} hint="One or two sentences." />
      <TextField label="Kind" name="eyebrow" hint="Optional. Stands in small letters below the title, for example “Enchantment”." />
      <TextField label="Leads to" name="href" placeholder="/wiki/land-claims" hint="Optional. A page of this site, or a full address starting with https://." />
      <div className="flex items-center gap-4">
        <div className="w-28 shrink-0">
          <Plate name={plate} />
        </div>
        <PlateSetting required value={plate} onSave={async (next) => setPlate(next)} />
      </div>
    </FormDialog>
  );
}
