import { editingDisabled, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { recordAuditLog, tagSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { tagUpdateSchema } from "@/lib/validation/content";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, withSeen(tagUpdateSchema));
  if (body instanceof Response) return body;
  const { was, ...fields } = body;

  return changeResponse("Tag", async (tx, { actorEmail }) => {
    const existing = await tx.tag.findUnique({ where: { id } });
    if (!existing) return null;
    requireSeen({ stored: existing, next: fields, was });
    if (fields.name && (await tx.tag.findFirst({ where: { name: fields.name, id: { not: id } } }))) {
      refuse(`There already is a tag named “${fields.name}”.`);
    }
    // Without a change there is nothing to write down, or to undo.
    if ((body.name ?? existing.name) === existing.name && (body.color ?? existing.color) === existing.color) return existing;

    const updated = await tx.tag.update({ where: { id }, data: fields });
    await recordAuditLog(tx, {
      entityType: "Tag",
      entityId: id,
      action: "update",
      before: tagSnapshot(existing),
      after: tagSnapshot(updated),
      actorEmail,
    });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("Tag", id, "Tag");
}
