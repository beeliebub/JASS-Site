import { editingDisabled, unauthorized } from "@/lib/api-response";
import { requireFreeName } from "@/lib/audit-entities";
import { customThemeSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { customThemeUpdateSchema } from "@/lib/validation/custom-themes";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, withSeen(customThemeUpdateSchema));
  if (body instanceof Response) return body;
  const { was, ...fields } = body;

  return changeResponse("Theme", async (tx, { actorEmail }) => {
    const existing = await tx.customTheme.findUnique({ where: { id } });
    if (!existing) return null;
    requireSeen({ stored: existing, next: fields, was });
    if (fields.name !== undefined) await requireFreeName(tx.customTheme, id, fields.name);

    const updated = await tx.customTheme.update({ where: { id }, data: fields });
    await recordAuditLog(tx, {
      entityType: "CustomTheme",
      entityId: id,
      action: "update",
      before: customThemeSnapshot(existing),
      after: customThemeSnapshot(updated),
      actorEmail,
    });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("CustomTheme", id, "Theme");
}
