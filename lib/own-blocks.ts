import { cache } from "react";
import type { BlockDefinitionWithFields } from "@/components/blocks/custom-fields/types";
import { blockDefinitionSnapshot } from "@/lib/audit-log";
import { safeJsonParse } from "@/lib/block-field-defaults";
import { prisma } from "@/lib/prisma";
import { revisionOf } from "@/lib/revision";
import type { BlockFieldType } from "@/lib/validation/block-definitions";

/** The blocks admins design themselves, for the pages under /admin/block-types. Everywhere else they come with the page they stand on (lib/content.ts). */

/** `revision` is what a save has to build on (lib/revision.ts). */
export type OwnBlock = BlockDefinitionWithFields & { description: string | null; revision: string };

/** Every page once, however often the block stands on it. */
const pagesWith = (blockDefinitionId: string) =>
  prisma.page.findMany({ where: { blocks: { some: { blockDefinitionId } } }, select: { slug: true, title: true }, orderBy: { title: "asc" } });

export async function getOwnBlocks() {
  const blocks = await prisma.blockDefinition.findMany({
    select: { id: true, name: true, description: true, _count: { select: { fields: true } } },
    orderBy: { name: "asc" },
  });
  return Promise.all(blocks.map(async ({ _count, ...block }) => ({ ...block, fieldCount: _count.fields, pages: await pagesWith(block.id) })));
}

export type OwnBlockSummary = Awaited<ReturnType<typeof getOwnBlocks>>[number];

export const getOwnBlock = cache(async (id: string) => {
  const stored = await prisma.blockDefinition.findUnique({ where: { id }, include: { fields: { orderBy: { order: "asc" } } } });
  if (!stored) return null;
  const block: OwnBlock = {
    ...stored,
    revision: revisionOf(blockDefinitionSnapshot(stored)),
    renderMode: stored.renderMode === "html" ? "html" : "fields",
    fields: stored.fields.map((field) => ({ ...field, fieldType: field.fieldType as BlockFieldType, config: safeJsonParse(field.config) })),
  };
  return { block, pages: await pagesWith(id) };
});
