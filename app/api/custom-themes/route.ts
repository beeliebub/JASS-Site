import { editingDisabled, unauthorized } from "@/lib/api-response";
import { requireFreeName } from "@/lib/audit-entities";
import { customThemeSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { customThemeCreateSchema } from "@/lib/validation/custom-themes";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, customThemeCreateSchema);
  if (body instanceof Response) return body;

  return changeResponse(
    "Theme",
    async (tx, { actorEmail }) => {
      await requireFreeName(tx.customTheme, "", body.name);
      const created = await tx.customTheme.create({ data: { ...body, createdBy: actorEmail } });
      await recordAuditLog(tx, { entityType: "CustomTheme", entityId: created.id, action: "create", before: null, after: customThemeSnapshot(created), actorEmail });
      return created;
    },
    { status: 201 },
  );
}
