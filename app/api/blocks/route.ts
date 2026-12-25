import { editingDisabled, unauthorized } from "@/lib/api-response";
import { requireBlockType } from "@/lib/audit-entities";
import { blockSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { moveBehind, nextPlace } from "@/lib/ordering";
import { readBody } from "@/lib/request-body";
import { buildDataSchemaFromDefinition } from "@/lib/validation/block-definitions";
import { blockCreateSchema, parseBlockData } from "@/lib/validation/blocks";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, blockCreateSchema);
  if (body instanceof Response) return body;
  const { pageId, type, behind } = body;

  return changeResponse(
    "Page",
    async (tx, { actorEmail }) => {
      if (!(await tx.page.findUnique({ where: { id: pageId }, select: { id: true } }))) return null;

      const definition = await requireBlockType(tx, { type, blockDefinitionId: type === "custom" ? (body.blockDefinitionId ?? null) : null });
      const parsed = definition ? buildDataSchemaFromDefinition(definition.fields).safeParse(body.data) : parseBlockData(type, body.data);
      if (!parsed.success) throw parsed.error;

      const list = { table: "block", parentId: pageId } as const;
      const { id } = await tx.block.create({
        data: { pageId, type, order: await nextPlace(tx, list), data: JSON.stringify(parsed.data), blockDefinitionId: definition?.id, updatedBy: actorEmail },
      });
      // It may have been deleted since the page was opened. Then the new block stays last.
      if (behind && (await tx.block.findFirst({ where: { id: behind, pageId }, select: { id: true } }))) await moveBehind(tx, list, id, [behind]);

      const block = await tx.block.findUniqueOrThrow({ where: { id } });
      await recordAuditLog(tx, { entityType: "Block", entityId: id, action: "create", before: null, after: blockSnapshot(block), actorEmail });
      return { id };
    },
    { status: 201 },
  );
}
