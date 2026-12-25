import { z } from "zod";
import { MAX_MARKDOWN } from "@/lib/text-limits";
import { plateSchema } from "@/lib/validation/blocks";
import { linkUrlSchema } from "@/lib/validation/links";

/**
 * The rows that belong to a block: rules, cards and posts, and the tags of
 * posts. A list gives its rows their place (lib/ordering.ts), and a row stays
 * with the block or section it was made in. So the update schemas know
 * neither the place nor the owner.
 */

/** Text somebody has to have written: spaces alone are none. */
const text = (max: number) => z.string().trim().min(1).max(max);

export const contentBlockValueSchema = z.object({ value: z.string().min(1).max(1000) });

export const ruleSectionCreateSchema = z.object({
  blockId: z.string().min(1),
  title: text(200),
  /** May be empty: a short section needs no introduction. */
  description: z.string().trim().max(1000),
});

export const ruleSectionUpdateSchema = ruleSectionCreateSchema.omit({ blockId: true }).partial();

export const ruleCreateSchema = z.object({
  sectionId: z.string().min(1),
  title: text(200),
  description: text(2000),
});

export const ruleUpdateSchema = ruleCreateSchema.omit({ sectionId: true }).partial();

export const featureCreateSchema = z.object({
  blockId: z.string().min(1),
  /** The words above the title. May be empty. */
  eyebrow: z.string().trim().max(80),
  title: text(200),
  description: text(1000),
  icon: plateSchema,
  accent: z.boolean().optional(),
  href: linkUrlSchema.nullable().optional(),
});

export const featureUpdateSchema = featureCreateSchema.omit({ blockId: true }).partial();

export const postCreateSchema = z.object({
  blockId: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use small letters, numbers and hyphens for the address."),
  /** Whether these tags exist is checked with the change itself (lib/tag-ownership.ts). */
  tagIds: z.array(z.string().min(1)).min(1).max(20),
  title: text(200),
  excerpt: text(1000),
  body: z.string().max(MAX_MARKDOWN).nullable().optional(),
  publishedAt: z.string().min(1).pipe(z.coerce.date()),
  author: z.string().max(200).nullable().optional(),
});

export const postUpdateSchema = postCreateSchema
  .omit({ blockId: true })
  .partial()
  /** `revisionOf()` the post this change builds on (lib/revision.ts). */
  .extend({ basedOn: z.string().max(100).optional() });

export const tagCreateSchema = z.object({
  name: text(60),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, "A color looks like #2f7d4f.")
    .toLowerCase(),
});

export const tagUpdateSchema = tagCreateSchema.partial();
