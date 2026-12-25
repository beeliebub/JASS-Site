import { editingDisabled, unauthorized } from "@/lib/api-response";
import { recordAuditLog, ruleSectionSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { nextPlace } from "@/lib/ordering";
import { readBody } from "@/lib/request-body";
import { ruleSectionCreateSchema } from "@/lib/validation/content";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, ruleSectionCreateSchema);
  if (body instanceof Response) return body;

  return changeResponse(
    "Rule list",
    async (tx, { actorEmail }) => {
      const ruleList = await tx.block.findFirst({ where: { id: body.blockId, type: "ruleList" } });
      if (!ruleList) return null;

      const order = await nextPlace(tx, { table: "ruleSection", parentId: body.blockId });
      const created = await tx.ruleSection.create({ data: { ...body, order } });
      await recordAuditLog(tx, { entityType: "RuleSection", entityId: created.id, action: "create", before: null, after: ruleSectionSnapshot(created), actorEmail });
      return created;
    },
    { status: 201 },
  );
}
