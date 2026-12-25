import { editingDisabled, unauthorized } from "@/lib/api-response";
import { recordAuditLog, ruleSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { nextPlace } from "@/lib/ordering";
import { readBody } from "@/lib/request-body";
import { ruleCreateSchema } from "@/lib/validation/content";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, ruleCreateSchema);
  if (body instanceof Response) return body;

  return changeResponse(
    "Rule section",
    async (tx, { actorEmail }) => {
      if (!(await tx.ruleSection.findUnique({ where: { id: body.sectionId } }))) return null;

      const order = await nextPlace(tx, { table: "rule", parentId: body.sectionId });
      const created = await tx.rule.create({ data: { ...body, order } });
      await recordAuditLog(tx, { entityType: "Rule", entityId: created.id, action: "create", before: null, after: ruleSnapshot(created), actorEmail });
      return created;
    },
    { status: 201 },
  );
}
