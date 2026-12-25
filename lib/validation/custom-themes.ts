import { z } from "zod";
import { CUSTOM_THEME_TOKEN_FIELDS, type CustomThemeTokenField } from "@/lib/themes";

/** Colors are kept in small letters, so that two themes that look the same are the same. */
const colorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "A color looks like #2f7d4f.")
  .toLowerCase();

export const customThemeCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  showInPicker: z.boolean().optional(),
  ...(Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [field, colorSchema])) as Record<CustomThemeTokenField, typeof colorSchema>),
});

export const customThemeUpdateSchema = customThemeCreateSchema.partial();
