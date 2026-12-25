import { editingDisabled, unauthorized } from "@/lib/api-response";
import { refuse, requireNavTargets } from "@/lib/audit-entities";
import { navItemSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse, movedResponse, moveSchema } from "@/lib/change-response";
import { closeGaps, nextPlace } from "@/lib/ordering";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { navItemUpdateSchema } from "@/lib/validation/nav-items";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, moveSchema.or(withSeen(navItemUpdateSchema)));
  if (body instanceof Response) return body;
  if ("move" in body) return movedResponse("NavItem", id, body.move, "Menu entry");
  const { was, ...changes } = body;
  // An entry leads to a page or to an address, so a new target takes the place of either.
  const fields = changes.href || changes.pageId ? { href: null, pageId: null, ...changes } : changes;

  return changeResponse("Menu entry", async (tx, { actorEmail }) => {
    const existing = await tx.navItem.findUnique({ where: { id }, include: { _count: { select: { children: true } } } });
    if (!existing) return null;
    requireSeen({ stored: existing, next: changes, was });

    const target = { ...existing, ...fields };
    if (target.parentId && existing._count.children > 0) {
      refuse("This entry has a menu of its own, so it can't become part of another one.");
    }
    if (target.parentId === id) refuse("A menu entry can't be inside itself.");
    await requireNavTargets(tx, target);

    const changesList = target.parentId !== existing.parentId;
    const order = changesList ? await nextPlace(tx, { table: "navItem", parentId: target.parentId }) : existing.order;
    const updated = await tx.navItem.update({ where: { id }, data: { ...fields, order } });
    if (changesList) await closeGaps(tx, { table: "navItem", parentId: existing.parentId });

    await recordAuditLog(tx, {
      entityType: "NavItem",
      entityId: id,
      action: "update",
      before: navItemSnapshot(existing),
      after: navItemSnapshot(updated),
      actorEmail,
    });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("NavItem", id, "Menu entry");
}
