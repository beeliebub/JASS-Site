import { apiSuccess, editingDisabled, internalError, notFound, unauthorized } from "@/lib/api-response";
import { blockFieldRow, requireFreeName } from "@/lib/audit-entities";
import { blockDefinitionSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse } from "@/lib/change-response";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { requireUnchanged, withRevision } from "@/lib/revision";
import { blockDefinitionEffectiveRenderSchema, blockDefinitionUpdateSchema } from "@/lib/validation/block-definitions";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();

  const { id } = await params;

  try {
    const definition = await prisma.blockDefinition.findUnique({
      where: { id },
      include: { fields: { orderBy: { order: "asc" } }, _count: { select: { blocks: true } } },
    });
    return definition ? apiSuccess(definition) : notFound("Own block");
  } catch (error) {
    return internalError(error, "reading an own block");
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, withRevision(blockDefinitionUpdateSchema));
  if (body instanceof Response) return body;
  const { basedOn, ...changes } = body;
  const { fields, ...definition } = changes;

  return changeResponse("Own block", async (tx, { actorEmail }) => {
    const existing = await tx.blockDefinition.findUnique({ where: { id }, include: { fields: true } });
    if (!existing) return null;
    if (changes.name !== undefined && changes.name !== existing.name) await requireFreeName(tx.blockDefinition, id, changes.name);

    // A template and the fields it names have to fit together, whichever of them the request changes.
    const before = blockDefinitionSnapshot(existing);
    blockDefinitionEffectiveRenderSchema.parse({ ...before, ...changes });

    // The fields are replaced as a whole: telling a renamed field from a
    // removed and an added one isn't possible anyway.
    if (fields) await tx.blockFieldDefinition.deleteMany({ where: { blockDefinitionId: id } });
    const updated = await tx.blockDefinition.update({
      where: { id },
      data: { ...definition, ...(fields ? { fields: { create: fields.map(blockFieldRow) } } : {}) },
      include: { fields: true },
    });
    const after = blockDefinitionSnapshot(updated);
    requireUnchanged({ stored: before, next: after, basedOn });
    await recordAuditLog(tx, { entityType: "BlockDefinition", entityId: id, action: "update", before, after, actorEmail });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("BlockDefinition", id, "Own block");
}
