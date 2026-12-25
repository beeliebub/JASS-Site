/**
 * What the fields of an own block start with. Kept free of zod (see
 * lib/block-types.ts) because the block editor needs it in the browser.
 */

/** What has to be known about a field to fill it or to check it. `config` depends on the kind of field. The database keeps it as text; a list keeps the fields of its rows in there, read already. */
export type BlockDefinitionFieldLike = { key: string; fieldType: string; required: boolean; config: unknown };

type Values = Record<string, unknown>;

export const isValues = (value: unknown): value is Values => typeof value === "object" && value !== null && !Array.isArray(value);

export function safeJsonParse(raw: string): unknown {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    // Whoever looks at the page only sees that its content is gone.
    console.error(`Something stored is not valid JSON and counts as empty: ${raw.slice(0, 100)}`);
    return {};
  }
}

export function fieldConfig({ config }: { config?: unknown }): Values {
  const read = typeof config === "string" ? safeJsonParse(config) : config;
  return isValues(read) ? read : {};
}

const listIn = (config: Values, name: string) => (Array.isArray(config[name]) ? (config[name] as unknown[]) : []).filter(isValues);

/** The fields that every row of a list has. They are never lists themselves. */
export function rowFields(list: { config?: unknown }): BlockDefinitionFieldLike[] {
  return listIn(fieldConfig(list), "fields").flatMap(({ key, fieldType, required, config }) =>
    typeof key === "string" && typeof fieldType === "string" ? [{ key, fieldType, required: required === true, config }] : [],
  );
}

/** What a choice offers: what is stored, and what people read. */
export function choiceOptions(choice: { config?: unknown }): { value: string; label: string }[] {
  return listIn(fieldConfig(choice), "options").flatMap(({ value, label }) =>
    typeof value === "string" && value ? [{ value, label: typeof label === "string" ? label : value }] : [],
  );
}

/** The value of a field in a new block or a new row. It has to pass the rules in lib/validation/block-definitions.ts, or the block can't be added at all. */
export function startingValue(field: BlockDefinitionFieldLike): unknown {
  switch (field.fieldType) {
    case "text":
    case "richText":
    case "color":
    case "link":
    case "image":
      return "";
    case "number": {
      if (!field.required) return null;
      const { min, max } = fieldConfig(field);
      return typeof min === "number" ? min : Math.min(0, typeof max === "number" ? max : 0);
    }
    case "boolean":
      return false;
    case "select":
      return choiceOptions(field)[0]?.value ?? "";
    case "repeater":
      return [];
    default:
      return null;
  }
}

export function defaultDataForFields(fields: readonly BlockDefinitionFieldLike[]): Values {
  return Object.fromEntries(fields.map((field) => [field.key, startingValue(field)]));
}
