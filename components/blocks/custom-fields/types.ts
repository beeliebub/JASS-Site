import type { BlockFieldType } from "@/lib/validation/block-definitions";

/** One field of a block type made by admins, or of the items in one of its lists. `config` depends on `fieldType`. */
export type CustomFieldDef = {
  id: string;
  key: string;
  label: string;
  fieldType: BlockFieldType;
  order: number;
  required: boolean;
  helpText: string | null;
  config: unknown;
};

/** A block type made by admins, as far as its blocks need to know it. */
export type BlockDefinitionWithFields = {
  id: string;
  name: string;
  layout: string;
  renderMode: "fields" | "html";
  htmlTemplate: string | null;
  remapThemeColors: boolean;
  fields: CustomFieldDef[];
};
