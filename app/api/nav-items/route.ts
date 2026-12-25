import { editingDisabled, unauthorized } from "@/lib/api-response";
import { requireNavTargets } from "@/lib/audit-entities";
import { navItemSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { nextPlace } from "@/lib/ordering";
import { readBody } from "@/lib/request-body";
import { navItemCreateSchema } from "@/lib/validation/nav-items";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, navItemCreateSchema);
  if (body instanceof Response) return body;

  return changeResponse(
    "Menu entry",
    async (tx, { actorEmail }) => {
      await requireNavTargets(tx, body);
      const order = await nextPlace(tx, { table: "navItem", parentId: body.parentId });
      const created = await tx.navItem.create({ data: { ...body, order } });
      await recordAuditLog(tx, { entityType: "NavItem", entityId: created.id, action: "create", before: null, after: navItemSnapshot(created), actorEmail });
      return created;
    },
    { status: 201 },
  );
}
