import type { CustomFieldDef } from "@/components/blocks/custom-fields/types";

/** The fields every item of a list field has. They are kept inside the list's own `config`, not in rows of their own,
 * and are never lists themselves (lib/validation/block-definitions.ts). */
export function parseItemFields(config: unknown): CustomFieldDef[] {
  const stored = (config as { fields?: unknown } | null)?.fields;
  if (!Array.isArray(stored)) return [];
  return stored
    .map((item, index): CustomFieldDef => {
      const field = (item && typeof item === "object" ? item : {}) as Partial<CustomFieldDef>;
      const key = typeof field.key === "string" ? field.key : `field-${index}`;
      return {
        id: key,
        key,
        label: typeof field.label === "string" ? field.label : key,
        fieldType: typeof field.fieldType === "string" ? field.fieldType : "text",
        order: typeof field.order === "number" ? field.order : index,
        required: field.required === true,
        helpText: typeof field.helpText === "string" ? field.helpText : null,
        config: field.config ?? {},
      };
    })
    .sort((a, b) => a.order - b.order);
}
