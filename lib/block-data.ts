import type { z } from "zod";
import type { BlockData } from "@/components/blocks/types";
import { defaultBlockData } from "@/lib/block-defaults";
import { isValues, rowFields, safeJsonParse, startingValue, type BlockDefinitionFieldLike } from "@/lib/block-field-defaults";
import type { BlockType } from "@/lib/block-types";
import { fieldValueSchema } from "@/lib/validation/block-definitions";
import { blockDataSchemas } from "@/lib/validation/blocks";

type Fields = Record<string, unknown>;

/**
 * Stored data, made to fit its type as it is now. Only what no longer fits
 * falls away: one item of a list, or else a field, which gets its default.
 * Replacing everything would blank the block for visitors after any change of
 * its type, and the next edit would store those blanks.
 */
function fit(schema: z.ZodType, stored: unknown, defaults: Fields): Fields {
  const data: Fields = { ...defaults, ...(stored && typeof stored === "object" ? stored : {}) };
  const result = schema.safeParse(data);
  if (result.success) return result.data as Fields;

  const badItems = new Map<string, Set<number>>();
  for (const { path } of result.error.issues) {
    const [field, item] = [String(path[0]), path[1]];
    if (typeof item === "number" && Array.isArray(data[field])) badItems.set(field, (badItems.get(field) ?? new Set()).add(item));
    else data[field] = defaults[field];
  }
  for (const [field, items] of badItems) {
    if (Array.isArray(data[field])) data[field] = data[field].filter((_, index) => !items.has(index));
  }
  const repaired = schema.safeParse(data);
  return repaired.success ? (repaired.data as Fields) : defaults;
}

export function builtInBlockData<Type extends BlockType>(type: Type, stored: string): BlockData<Type> {
  return fit(blockDataSchemas[type], safeJsonParse(stored), defaultBlockData[type] as Fields) as BlockData<Type>;
}

/** Makes a function that fits stored values to these fields. Links stay as they are, also odd ones: a page is the wrong place to notice them. */
function fitter(fields: readonly BlockDefinitionFieldLike[]): (stored: unknown) => Fields {
  const parts = fields.map((field) => {
    const start = startingValue(field);
    const fitRow = field.fieldType === "repeater" && fitter(rowFields(field));
    const schema = fieldValueSchema(field, () => true);
    const fitValue = (value: unknown) => {
      if (fitRow) return Array.isArray(value) ? value.map(fitRow) : start;
      return value !== undefined && schema.safeParse(value).success ? value : start;
    };
    return [field.key, fitValue] as const;
  });
  return (stored) => Object.fromEntries(parts.map(([key, fitValue]) => [key, fitValue(isValues(stored) ? stored[key] : undefined)]));
}

/**
 * The same for an own block, but value by value, in the rows of its lists too.
 * Its fields change far more often than those of the built-in blocks, and a
 * new field must not cost a page the rows that were written before it.
 */
export function customBlockData(fields: readonly BlockDefinitionFieldLike[], stored: string): Fields {
  return fitter(fields)(safeJsonParse(stored));
}
