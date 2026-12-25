import { editingDisabled, unauthorized } from "@/lib/api-response";
import { recordAuditLog, ruleSectionSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse, movedResponse, moveSchema } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { ruleSectionUpdateSchema } from "@/lib/validation/content";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, moveSchema.or(withSeen(ruleSectionUpdateSchema)));
  if (body instanceof Response) return body;
  if ("move" in body) return movedResponse("RuleSection", id, body.move, "Rule section");
  const { was, ...fields } = body;

  return changeResponse("Rule section", async (tx, { actorEmail }) => {
    const existing = await tx.ruleSection.findUnique({ where: { id } });
    if (!existing) return null;
    requireSeen({ stored: existing, next: fields, was });

    const updated = await tx.ruleSection.update({ where: { id }, data: fields });
    await recordAuditLog(tx, {
      entityType: "RuleSection",
      entityId: id,
      action: "update",
      before: ruleSectionSnapshot(existing),
      after: ruleSectionSnapshot(updated),
      actorEmail,
    });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("RuleSection", id, "Rule section");
}
