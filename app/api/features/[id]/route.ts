import { editingDisabled, unauthorized } from "@/lib/api-response";
import { featureSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse, movedResponse, moveSchema } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { featureUpdateSchema } from "@/lib/validation/content";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, moveSchema.or(withSeen(featureUpdateSchema)));
  if (body instanceof Response) return body;
  if ("move" in body) return movedResponse("Feature", id, body.move, "Feature");
  const { was, ...fields } = body;

  return changeResponse("Feature", async (tx, { actorEmail }) => {
    const existing = await tx.feature.findUnique({ where: { id } });
    if (!existing) return null;
    requireSeen({ stored: existing, next: fields, was });

    const updated = await tx.feature.update({ where: { id }, data: fields });
    await recordAuditLog(tx, {
      entityType: "Feature",
      entityId: id,
      action: "update",
      before: featureSnapshot(existing),
      after: featureSnapshot(updated),
      actorEmail,
    });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("Feature", id, "Feature");
}
