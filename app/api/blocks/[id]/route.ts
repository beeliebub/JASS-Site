import { editingDisabled, unauthorized } from "@/lib/api-response";
import { requireBlockType } from "@/lib/audit-entities";
import { blockSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { safeJsonParse } from "@/lib/block-field-defaults";
import { changeResponse, deletedResponse, movedResponse, moveSchema } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireUnchanged, revisionOf } from "@/lib/revision";
import { buildDataSchemaFromDefinition } from "@/lib/validation/block-definitions";
import { blockUpdateSchema, parseBlockData } from "@/lib/validation/blocks";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, moveSchema.or(blockUpdateSchema));
  if (body instanceof Response) return body;
  if ("move" in body) return movedResponse("Block", id, body.move, "Block");

  return changeResponse("Block", async (tx, { actorEmail }) => {
    const existing = await tx.block.findUnique({ where: { id } });
    if (!existing) return null;

    const definition = await requireBlockType(tx, existing);
    const parsed = definition ? buildDataSchemaFromDefinition(definition.fields, safeJsonParse(existing.data)).safeParse(body.data) : parseBlockData(existing.type, body.data);
    if (!parsed.success) throw parsed.error;

    const data = JSON.stringify(parsed.data);
    requireUnchanged({ stored: existing.data, next: data, basedOn: body.basedOn });

    const block = await tx.block.update({ where: { id }, data: { data, updatedBy: actorEmail } });
    await recordAuditLog(tx, {
      entityType: "Block",
      entityId: id,
      action: "update",
      before: blockSnapshot(existing),
      after: blockSnapshot(block),
      actorEmail,
    });
    return { id, revision: revisionOf(data) };
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("Block", id, "Block");
}
