"use client";

import type { ReactNode } from "react";
import { EditableText } from "@/components/admin/editable-text";
import { AddButton } from "@/components/admin/list-controls";
import { listChanges } from "@/components/admin/list-changes";
import { MarkdownField } from "@/components/admin/markdown-field";
import { ChoiceSetting, NumberSetting, PictureSetting, SwitchSetting } from "@/components/admin/settings";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { ColorSetting } from "@/components/blocks/custom-fields/color-setting";
import { parseItemFields } from "@/components/blocks/custom-fields/item-fields";
import type { BlockDefinitionWithFields, CustomFieldDef } from "@/components/blocks/custom-fields/types";
import { ItemSettings } from "@/components/blocks/editors/item-settings";
import { Section } from "@/components/blocks/section";
import type { SaveData } from "@/components/blocks/types";
import { customField, CustomHtml, CustomItem, CustomLayout } from "@/components/blocks/views/custom-view";
import { Markdown } from "@/components/markdown";
import { defaultDataForFields } from "@/lib/block-field-defaults";
import { MAX_MARKDOWN } from "@/lib/text-limits";

type Item = Record<string, unknown>;

type FieldEditorProps = {
  field: CustomFieldDef;
  value: unknown;
  /** Unique for this text on the whole site, so that its draft can be found again. */
  draftId: string;
  /** Inside a heading only the text itself may stand. */
  inHeading?: boolean;
  onSave: (next: unknown | ((current: unknown) => unknown), done?: string) => Promise<void>;
};

/** A field with its hint. */
function Hinted({ hint, children }: { hint: string | null; children: ReactNode }) {
  return (
    <div className="flex max-w-full min-w-0 flex-col items-start gap-2">
      {children}
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

function FieldEditor({ field, value, draftId, inHeading, onSave }: FieldEditorProps) {
  const { label, required, helpText, fieldType } = field;
  const text = typeof value === "string" ? value : "";
  const config = (field.config ?? {}) as { min?: number; max?: number; options?: { value: string; label: string }[] };

  switch (fieldType) {
    case "text": {
      const input = <EditableText wraps value={text} onSave={onSave} label={label} allowEmpty={!required} placeholder={label} />;
      return inHeading ? input : <Hinted hint={helpText}>{input}</Hinted>;
    }
    case "link":
      return (
        <Hinted hint={helpText}>
          {customField(field, text || "#")}
          <span className="mt-1.5 flex min-w-0 flex-wrap items-baseline gap-2.5 text-sm wrap-anywhere">
            <span className="text-muted">Leads to:</span>
            <EditableText wraps value={text} onSave={onSave} label={`link of “${label}”`} allowEmpty={!required} placeholder="nowhere, for example /rules" />
          </span>
        </Hinted>
      );
    case "richText":
      return (
        <Hinted hint={helpText}>
          <div className="w-full">
            <MarkdownField id={draftId} label={label} value={text} max={MAX_MARKDOWN} onSave={onSave} preview={(markdown) => <Markdown titled>{markdown}</Markdown>} />
          </div>
        </Hinted>
      );
    case "number":
      return (
        <Hinted hint={helpText}>
          <NumberSetting label={label} value={typeof value === "number" ? value : null} min={config.min} max={config.max} empty={required ? undefined : "none"} onSave={onSave} />
        </Hinted>
      );
    case "boolean":
      return (
        <Hinted hint={helpText}>
          <SwitchSetting label={label} value={value === true} onSave={onSave} />
        </Hinted>
      );
    case "color":
      return (
        <Hinted hint={helpText}>
          <ColorSetting label={label} value={text} required={required} onSave={onSave} />
        </Hinted>
      );
    case "image":
      return (
        <Hinted hint={helpText}>
          {customField(field, text)}
          <PictureSetting label={label} value={text} required={required} onSave={(src) => onSave(src)} />
        </Hinted>
      );
    case "select": {
      const options = Object.fromEntries((config.options ?? []).map((option) => [option.value, option.label]));
      return (
        <Hinted hint={helpText}>
          <ChoiceSetting label={label} value={text} choices={required && text ? options : { "": "None", ...options }} onSave={onSave} />
        </Hinted>
      );
    }
    case "repeater":
      return <ListEditor field={field} value={value} draftId={draftId} onSave={onSave} />;
  }
}

function ListEditor({ field, value, draftId, onSave }: Pick<FieldEditorProps, "field" | "value" | "draftId" | "onSave">) {
  const itemFields = parseItemFields(field.config);
  const items = Array.isArray(value) ? (value as Item[]) : [];
  const keys = useItemKeys(items);
  const changes = listChanges<Item>((edit, done) => onSave((current: unknown) => edit(Array.isArray(current) ? (current as Item[]) : []), done));
  const addNew = () => changes.add(defaultDataForFields(itemFields.map((itemField) => ({ ...itemField, config: JSON.stringify(itemField.config) }))));
  return (
    <>
      <ul className="fields-list">
        {items.map((item, index) => (
          <CustomItem
            key={keys[index]}
            fields={itemFields}
            renderField={(itemField, inHeading) => (
              <FieldEditor field={itemField} value={item[itemField.key]} draftId={`${draftId}.${keys[index]}.${itemField.key}`} inHeading={inHeading} onSave={(next) => changes.edit(index, { [itemField.key]: next })} />
            )}
            controls={<ItemSettings what="entry" name={`${field.label} ${index + 1}`} index={index} count={items.length} onMove={(direction) => changes.move(index, direction)} onDelete={() => changes.remove(index)} />}
          />
        ))}
      </ul>
      <AddButton onClick={addNew}>Add to “{field.label}”</AddButton>
    </>
  );
}

/** The editor of a block whose type was made by an admin: its fields in the layout visitors see, or, for a type with its own HTML, one below the other with the result underneath. */
export function CustomEditor({ id, definition, data, renderedHtml, onSaveData }: { id: string; definition: BlockDefinitionWithFields; data: Item; renderedHtml?: string; onSaveData: SaveData<Item> }) {
  const editor = (field: CustomFieldDef, inHeading?: boolean) => (
    <FieldEditor
      field={field}
      value={data[field.key]}
      draftId={`${id}.${field.key}`}
      inHeading={inHeading}
      onSave={(next, done) => onSaveData((current) => ({ ...current, [field.key]: typeof next === "function" ? next(current[field.key]) : next }), done)}
    />
  );

  if (definition.renderMode !== "html") return <CustomLayout definition={definition} renderField={editor} />;
  return (
    <Section flow>
      <div className="fields">
        {definition.fields.map((field) => (
          <div key={field.key} className="w-full">
            {editor(field)}
          </div>
        ))}
      </div>
      <p className="mt-8 mb-4 border-t border-border-strong pt-4 text-sm text-muted">This is what visitors see:</p>
      {/* The same finished HTML as in the visitors' view. */}
      {renderedHtml && <CustomHtml html={renderedHtml} />}
    </Section>
  );
}
