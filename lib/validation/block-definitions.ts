import { z } from "zod";
import { choiceOptions, fieldConfig, rowFields, type BlockDefinitionFieldLike } from "@/lib/block-field-defaults";
import { templateProblems } from "@/lib/custom-html-template";
import { hrefSchema, LINK_HINT } from "@/lib/validation/links";

/**
 * The rules for own blocks (`BlockDefinition` with its fields), and for what a
 * block made from one may store. Unlike those of the built-in blocks in
 * lib/validation/blocks.ts, the second kind is put together on request, from the
 * fields in the database.
 */

const rowFieldTypeSchema = z.enum(["text", "richText", "number", "boolean", "color", "image", "link", "select"]);

/** Rows take their fields from the shorter list above. So a list inside a list is impossible, not just forbidden. */
const blockFieldTypeSchema = z.enum([...rowFieldTypeSchema.options, "repeater"]);
export type BlockFieldType = z.infer<typeof blockFieldTypeSchema>;

/** Stable machine identifiers remain single kebab-case segments even though
 * Page slugs can contain nested path segments. */
const fieldKeySchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use small letters, numbers and hyphens.");

const numberConfigSchema = z
  .object({ min: z.number().optional(), max: z.number().optional() })
  .refine(({ min, max }) => min === undefined || max === undefined || min <= max, {
    message: "The smallest number can’t be larger than the largest.",
    path: ["max"],
  });

const selectConfigSchema = z
  .object({ options: z.array(z.object({ value: z.string().min(1).max(100), label: z.string().min(1).max(200) })).min(1).max(50) })
  .refine(({ options }) => new Set(options.map(({ value }) => value)).size === options.length, {
    message: "Every choice needs a value of its own.",
    path: ["options"],
  });

/** What stands in `config`, by the kind of field. The others have no settings. */
const rowConfigSchemas: Partial<Record<BlockFieldType, z.ZodType>> = {
  number: numberConfigSchema,
  link: z.object({ allowNewTab: z.boolean() }),
  select: selectConfigSchema,
};

const fieldShape = {
  key: fieldKeySchema,
  label: z.string().trim().min(1).max(200),
  order: z.number().int(),
  required: z.boolean().default(false),
  helpText: z.string().max(500).nullable().optional(),
  config: z.unknown(),
};

/** `config` depends on `fieldType`, so it can only be checked once the field as a whole is known. */
function refineConfig(schemas: Partial<Record<BlockFieldType, z.ZodType>>) {
  return ({ fieldType, config }: { fieldType: BlockFieldType; config?: unknown }, ctx: z.RefinementCtx) => {
    const parsed = (schemas[fieldType] ?? z.object({})).safeParse(config);
    for (const issue of parsed.error?.issues ?? []) ctx.addIssue({ ...issue, path: ["config", ...issue.path] });
  };
}

/** Two fields with one key would share one value. */
function refineUniqueKeys(data: { fields?: { key: string }[] }, ctx: z.RefinementCtx) {
  const seen = new Set<string>();
  data.fields?.forEach(({ key }, index) => {
    if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["fields", index, "key"], message: `Two fields have the same placeholder {{${key}}}. Delete one of them, and add it again.` });
    seen.add(key);
  });
}

const rowFieldSchema = z.object({ ...fieldShape, fieldType: rowFieldTypeSchema }).superRefine(refineConfig(rowConfigSchemas));
const repeaterConfigSchema = z.object({ fields: z.array(rowFieldSchema).min(1).max(20) }).superRefine(refineUniqueKeys);
const fieldsSchema = z
  .array(z.object({ ...fieldShape, fieldType: blockFieldTypeSchema }).superRefine(refineConfig({ ...rowConfigSchemas, repeater: repeaterConfigSchema })))
  .max(50);

const definitionShape = {
  name: z.string().trim().min(1).max(200),
  description: z.string().max(1000).nullable().optional(),
  layout: z.string().min(1).max(80),
  renderMode: z.enum(["fields", "html"]),
  htmlTemplate: z.string().max(50_000).nullable().optional(),
  remapThemeColors: z.boolean(),
  fields: fieldsSchema,
};

function refineTemplate(data: { renderMode: "fields" | "html"; htmlTemplate?: string | null; fields: BlockDefinitionFieldLike[] }, ctx: z.RefinementCtx) {
  if (data.renderMode !== "html") return;
  const problems = data.htmlTemplate?.trim() ? templateProblems(data.htmlTemplate, data.fields) : ["The HTML is still empty."];
  for (const message of problems) ctx.addIssue({ code: "custom", path: ["htmlTemplate"], message });
}

export const blockDefinitionCreateSchema = z
  .object({ ...definitionShape, renderMode: definitionShape.renderMode.default("fields"), remapThemeColors: z.boolean().default(false) })
  .superRefine(refineUniqueKeys)
  .superRefine(refineTemplate);

export const blockDefinitionUpdateSchema = z.object(definitionShape).partial().superRefine(refineUniqueKeys);

/** For an own block as it will be once a change of some of its parts is in place. */
export const blockDefinitionEffectiveRenderSchema = z
  .object({ renderMode: definitionShape.renderMode, htmlTemplate: definitionShape.htmlTemplate, fields: fieldsSchema })
  .superRefine(refineUniqueKeys)
  .superRefine(refineTemplate);

type IsStored = (href: string) => boolean;

function schemaOfKind(field: BlockDefinitionFieldLike, isStored: IsStored): z.ZodType {
  switch (field.fieldType) {
    case "text":
    case "richText":
    case "color":
    case "image":
      return z.string();
    case "link":
      // Empty is fine even where a link is required: in a new block it leads nowhere yet.
      return z
        .string()
        .trim()
        .refine((href) => href === "" || isStored(href) || hrefSchema.safeParse(href).success, LINK_HINT);
    case "number": {
      const { min, max } = fieldConfig(field);
      const number = z
        .number()
        .min(typeof min === "number" ? min : -Infinity)
        .max(typeof max === "number" ? max : Infinity);
      return field.required ? number : number.nullable();
    }
    case "boolean":
      return z.boolean();
    case "select": {
      const values = choiceOptions(field).map(({ value }) => value);
      if (values.length === 0) return z.string();
      return field.required ? z.enum(values) : z.enum([...values, ""]);
    }
    case "repeater":
      return z.array(dataSchema(rowFields(field), isStored));
    default:
      return z.unknown();
  }
}

export function fieldValueSchema(field: BlockDefinitionFieldLike, isStored: IsStored): z.ZodType {
  const schema = schemaOfKind(field, isStored);
  return field.required ? schema : schema.optional();
}

const dataSchema = (fields: readonly BlockDefinitionFieldLike[], isStored: IsStored) => z.object(Object.fromEntries(fields.map((field) => [field.key, fieldValueSchema(field, isStored)])));

/**
 * What a block made from an own block may store. `stored` is what it holds
 * already: a link in there that breaks the rule may stay until somebody changes
 * it. Otherwise one old link would keep everything else in the block from being saved.
 */
export function buildDataSchemaFromDefinition(fields: readonly BlockDefinitionFieldLike[], stored?: unknown) {
  const known = JSON.stringify(stored ?? null);
  return dataSchema(fields, (href) => known.includes(JSON.stringify(href)));
}
