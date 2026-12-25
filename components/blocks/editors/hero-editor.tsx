"use client";

import { EditableContent } from "@/components/admin/editable-content";
import { EditableText } from "@/components/admin/editable-text";
import { listChanges } from "@/components/admin/list-changes";
import { ChoiceSetting, SettingsBar } from "@/components/admin/settings";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { AddItem, ItemSettings, LinkSetting, TextSetting } from "@/components/blocks/editors/item-settings";
import type { BlockData, BlockEditorProps } from "@/components/blocks/types";
import { DEFAULT_HERO_SIGNS, HeroFrame, heroSignClass, type HeroSign } from "@/components/blocks/views/hero-view";
import { CONTENT_KEYS } from "@/lib/content-keys";

const LOOKS = { primary: "Filled", neutral: "Outline" };

/** Name, tagline and address belong to the whole site; a page can replace the first two for itself, and choose its signs. */
export function HeroEditor({ data, references: { site, ownServer, wikiEntries, openPages }, onSaveData }: BlockEditorProps<"hero">) {
  const signs = data.buttons?.length ? data.buttons : DEFAULT_HERO_SIGNS;
  const keys = useItemKeys(signs);
  if (!site) return null;
  const { headingOverride, taglineOverride } = data;
  const save = (patch: Partial<BlockData<"hero">>) => onSaveData((current) => ({ ...current, ...patch }));
  const changes = listChanges<HeroSign>((edit, done) => onSaveData((current) => ({ ...current, buttons: edit(current.buttons?.length ? current.buttons : DEFAULT_HERO_SIGNS) }), done));

  const nameHere = { value: headingOverride ?? "", onSave: (text: string) => save({ headingOverride: text || null }), label: "name on this page only", allowEmpty: true, placeholder: "none" };
  const taglineHere = { value: taglineOverride ?? "", onSave: (text: string) => save({ taglineOverride: text || null }), label: "tagline on this page only", allowEmpty: true, placeholder: "none" };

  return (
    <>
      <SettingsBar typed>
        <TextSetting name="Another name, only on this page" {...nameHere} />
        <TextSetting name="Another tagline, only on this page" {...taglineHere} />
        <p className="basis-full text-muted">The numbers are the entries on the wiki’s front page. An entry gets one here if its drawing is also part of the big one.</p>
      </SettingsBar>
      <HeroFrame
        name={headingOverride || site.heroName}
        tagline={taglineOverride ? <EditableText wraps {...taglineHere} /> : <EditableContent wraps contentKey={CONTENT_KEYS.heroTagline} value={site.heroTagline} label="tagline" />}
        address={site.serverIp}
        fields={{
          name: headingOverride ? <EditableText wraps {...nameHere} /> : <EditableContent wraps contentKey={CONTENT_KEYS.heroName} value={site.heroName} label="server name" />,
          address: <EditableContent contentKey={CONTENT_KEYS.serverIp} value={site.serverIp} label="server address" />,
        }}
        ownServer={ownServer}
        entries={wikiEntries}
        signs={
          <>
            {signs.map(({ label, href, tone }, index) => (
              <li key={keys[index]} className="w-full">
                <span className={heroSignClass(tone)}>
                  <span className="board">
                    <EditableText wraps value={label} onSave={(next) => changes.edit(index, { label: next })} label={`text of sign ${index + 1}`} />
                  </span>
                </span>
                <ItemSettings what="sign" name={label} index={index} count={signs.length} canDelete={signs.length > 1} onMove={(direction) => changes.move(index, direction)} onDelete={() => changes.remove(index)}>
                  <LinkSetting value={href} of={`“${label}”`} openPages={openPages} otherwise="Visitors don’t get this sign." onSave={(next) => changes.edit(index, { href: next })} />
                  <ChoiceSetting label="Look" value={tone === "primary" ? "primary" : "neutral"} choices={LOOKS} onSave={(next) => changes.edit(index, { tone: next })} />
                </ItemSettings>
              </li>
            ))}
            <li>
              <AddItem what="sign" count={signs.length} most={4} onAdd={() => changes.add({ label: "New sign", href: "/", tone: "neutral" })} />
            </li>
          </>
        }
      />
    </>
  );
}
