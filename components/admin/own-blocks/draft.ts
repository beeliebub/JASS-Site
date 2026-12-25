import { parseItemFields } from "@/components/blocks/custom-fields/item-fields";
import type { CustomFieldDef } from "@/components/blocks/custom-fields/types";
import { canStayEmpty, LOOKS, type Kind, type Look } from "@/components/admin/own-blocks/kinds";
import { addressFromTitle } from "@/lib/address-from-title";
import { choiceOptions, fieldConfig } from "@/lib/block-field-defaults";
import type { OwnBlock } from "@/lib/own-blocks";

/**
 * What the editor of an own block works on: everything as it stands in its
 * fields, until it is saved as a whole. Settings of other kinds stay in a
 * field, so that trying out a kind loses nothing.
 */

export type DraftChoice = { id: string; label: string; value: string; stored: boolean };

export type DraftField = {
  id: string;
  /** The placeholder. On the pages, what somebody filled in is kept under this name. */
  key: string;
  /** Pages may hold something in it already, so its placeholder must stay. */
  stored: boolean;
  storedKind?: Kind;
  label: string;
  kind: Kind;
  required: boolean;
  hint: string;
  min: string;
  max: string;
  newTab: boolean;
  choices: DraftChoice[];
  rowFields: DraftField[];
};

export type Draft = { name: string; description: string; look: Look; html: string; fitColors: boolean; fields: DraftField[] };

let made = 0;
/** Only for what is added in the browser. What is stored gets its id from its name, the same on the server and in the browser. */
const newId = () => `new-${++made}`;

/** A short name that works in HTML, and that nothing beside it has. */
export function shortName(text: string, taken: readonly string[]): string {
  const name = addressFromTitle(text).slice(0, 60).replace(/-+$/, "") || "field";
  let free = name;
  for (let number = 2; taken.includes(free); number++) free = `${name}-${number}`;
  return free;
}

export const newChoice = (choices: readonly DraftChoice[]): DraftChoice => ({
  id: newId(),
  label: "",
  value: shortName("", choices.map(({ value }) => value)),
  stored: false,
});

export const newField = (fields: readonly DraftField[]): DraftField => ({
  id: newId(),
  key: shortName("", fields.map(({ key }) => key)),
  stored: false,
  label: "",
  kind: "text",
  required: false,
  hint: "",
  min: "",
  max: "",
  newTab: false,
  choices: [],
  rowFields: [],
});

function fieldDraft(field: CustomFieldDef, inside = ""): DraftField {
  const config = fieldConfig(field);
  const id = `${inside}${field.key}`;
  return {
    id,
    key: field.key,
    stored: true,
    storedKind: field.fieldType,
    label: field.label,
    kind: field.fieldType,
    required: field.required,
    hint: field.helpText ?? "",
    min: typeof config.min === "number" ? String(config.min) : "",
    max: typeof config.max === "number" ? String(config.max) : "",
    newTab: config.allowNewTab === true,
    choices: choiceOptions(field).map(({ value, label }) => ({ id: value, label, value, stored: true })),
    rowFields: parseItemFields(config).map((rowField) => fieldDraft(rowField, `${id}/`)),
  };
}

export function draftOf(block: OwnBlock | undefined): Draft {
  if (!block) return { name: "", description: "", look: "stacked", html: "", fitColors: false, fields: [] };
  return {
    name: block.name,
    description: block.description ?? "",
    look: block.renderMode === "html" ? "html" : block.layout in LOOKS ? (block.layout as Look) : "stacked",
    html: block.htmlTemplate ?? "",
    fitColors: block.remapThemeColors,
    fields: block.fields.map((field) => fieldDraft(field)),
  };
}

const numberIn = (typed: string) => (typed.trim() === "" ? undefined : Number(typed));

function configBody(field: DraftField): Record<string, unknown> {
  switch (field.kind) {
    case "number":
      return { min: numberIn(field.min), max: numberIn(field.max) };
    case "link":
      return { allowNewTab: field.newTab };
    case "select":
      return { options: field.choices.map(({ label, value }) => ({ label: label.trim(), value })) };
    case "repeater":
      return { fields: field.rowFields.map(fieldBody) };
    default:
      return {};
  }
}

function fieldBody(field: DraftField, order: number): Omit<CustomFieldDef, "id"> {
  const { key, label, kind, required, hint } = field;
  return { key, label: label.trim(), fieldType: kind, order, required: required && canStayEmpty(kind), helpText: hint.trim() || null, config: configBody(field) };
}

/** What is sent to the server, and what the preview shows. */
export function bodyOf({ name, description, look, html, fitColors, fields }: Draft) {
  const ownHtml = look === "html";
  return {
    name: name.trim(),
    description: description.trim() || null,
    layout: ownHtml ? "stacked" : look,
    renderMode: ownHtml ? ("html" as const) : ("fields" as const),
    htmlTemplate: html.trim() ? html : null,
    remapThemeColors: fitColors,
    fields: fields.map(fieldBody),
  };
}

export type OwnBlockBody = ReturnType<typeof bodyOf>;
