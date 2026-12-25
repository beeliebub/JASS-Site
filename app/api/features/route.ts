import { editingDisabled, unauthorized } from "@/lib/api-response";
import { featureSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { nextPlace } from "@/lib/ordering";
import { readBody } from "@/lib/request-body";
import { featureCreateSchema } from "@/lib/validation/content";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, featureCreateSchema);
  if (body instanceof Response) return body;

  return changeResponse(
    "Feature grid",
    async (tx, { actorEmail }) => {
      const grid = await tx.block.findFirst({ where: { id: body.blockId, type: "featureGrid" } });
      if (!grid) return null;

      const order = await nextPlace(tx, { table: "feature", parentId: body.blockId });
      const created = await tx.feature.create({ data: { ...body, order } });
      await recordAuditLog(tx, { entityType: "Feature", entityId: created.id, action: "create", before: null, after: featureSnapshot(created), actorEmail });
      return created;
    },
    { status: 201 },
  );
}
