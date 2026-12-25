import { z } from "zod";
import { hrefSchema } from "@/lib/validation/links";

/**
 * The shape of a menu entry. Whether the page it leads to and the menu it
 * belongs to exist is checked with the change itself (`requireNavTargets` in
 * lib/audit-entities.ts), because only then is the answer still true.
 */

const fields = {
  label: z.string().trim().min(1).max(80),
  href: hrefSchema.nullable(),
  pageId: z.string().min(1).nullable(),
  parentId: z.string().min(1).nullable(),
};

const ONE_TARGET = { path: ["href"], message: "A menu entry leads either to a page or to an address." };

export const navItemCreateSchema = z
  .object({ label: fields.label, href: fields.href.default(null), pageId: fields.pageId.default(null), parentId: fields.parentId.default(null) })
  .refine((item) => Boolean(item.href) !== Boolean(item.pageId), ONE_TARGET);

export const navItemUpdateSchema = z
  .object(fields)
  .partial()
  .refine(
    (item) => (item.href === undefined && item.pageId === undefined) || Boolean(item.href) !== Boolean(item.pageId),
    ONE_TARGET,
  );
