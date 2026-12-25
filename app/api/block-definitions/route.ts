import { randomUUID } from "node:crypto";
import { apiSuccess, editingDisabled, internalError, unauthorized } from "@/lib/api-response";
import { blockFieldRow, requireFreeName } from "@/lib/audit-entities";
import { blockDefinitionSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { blockDefinitionCreateSchema } from "@/lib/validation/block-definitions";

/** For the window that adds a block to a page. */
export async function GET() {
  if (!(await requireAdmin())) return unauthorized();

  try {
    const definitions = await prisma.blockDefinition.findMany({
      include: { fields: { orderBy: { order: "asc" } }, _count: { select: { blocks: true } } },
      orderBy: { name: "asc" },
    });
    return apiSuccess(definitions);
  } catch (error) {
    return internalError(error, "listing the own blocks");
  }
}

/** Designing an own block is site editing like any other: not limited to owners. */
export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, blockDefinitionCreateSchema);
  if (body instanceof Response) return body;
  const { fields, ...definition } = body;

  return changeResponse(
    "Own block",
    async (tx, { actorEmail }) => {
      await requireFreeName(tx.blockDefinition, "", definition.name);
      const created = await tx.blockDefinition.create({
        data: { ...definition, key: randomUUID(), createdBy: actorEmail, fields: { create: fields.map(blockFieldRow) } },
        include: { fields: true },
      });
      await recordAuditLog(tx, {
        entityType: "BlockDefinition",
        entityId: created.id,
        action: "create",
        before: null,
        after: blockDefinitionSnapshot(created),
        actorEmail,
      });
      return created;
    },
    { status: 201 },
  );
}
