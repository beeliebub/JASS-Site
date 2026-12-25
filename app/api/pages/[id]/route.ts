import { randomUUID } from "node:crypto";
import { editingDisabled, unauthorized } from "@/lib/api-response";
import { refuse, removeWithHistory, requirePageFits, type HistoryContext } from "@/lib/audit-entities";
import { pageSnapshot, recordAuditLog, type TxClient } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { pagePath } from "@/lib/routes";
import {
  pageUpdateSchema,
  protectedPublishedChangeError,
  protectedRedirectChangeError,
  protectedSlugChangeError,
  serializeHeaderContent,
} from "@/lib/validation/pages";

const MAX_HOPS = 10;

/** A page that went from one address to another and is now to get its old one
 * back finds the forwarding it left there. That may go. */
async function removeForwarding(tx: TxClient, from: string, to: string, ctx: HistoryContext, changeId: string) {
  const occupant = await tx.page.findUnique({ where: { slug: from }, include: { _count: { select: { blocks: true } } } });
  if (!occupant?.redirectUrl || occupant._count.blocks > 0) return;

  let target: string | null = occupant.redirectUrl;
  for (let hop = 0; hop < MAX_HOPS && target?.startsWith("/"); hop++) {
    if (target === pagePath(to)) {
      await removeWithHistory(tx, "Page", occupant.id, ctx, changeId);
      return;
    }
    target = (await tx.page.findUnique({ where: { slug: target.slice(1) }, select: { redirectUrl: true } }))?.redirectUrl ?? null;
  }
}

/** Menus, articles and other sites keep pointing at the address a page had. */
async function leaveForwarding(tx: TxClient, old: { slug: string; title: string }, to: string, ctx: HistoryContext, changeId: string) {
  const page = await tx.page.create({
    data: { slug: old.slug, title: old.title, published: true, redirectUrl: pagePath(to), updatedBy: ctx.actorEmail },
  });
  await recordAuditLog(tx, {
    entityType: "Page",
    entityId: page.id,
    action: "create",
    before: null,
    after: pageSnapshot(page),
    actorEmail: ctx.actorEmail,
    changeId,
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, withSeen(pageUpdateSchema));
  if (body instanceof Response) return body;
  const { headerContent, was, ...changes } = body;
  // A page has one look, so choosing one takes the place of the other kind.
  const fields = changes.theme || changes.customThemeId ? { theme: null, customThemeId: null, ...changes } : changes;

  return changeResponse("Page", async (tx, ctx) => {
    const { actorEmail } = ctx;
    const existing = await tx.page.findUnique({ where: { id } });
    if (!existing) return null;
    requireSeen({ stored: pageSnapshot(existing), next: { ...changes, headerContent }, was });

    const fixed =
      protectedSlugChangeError(existing, fields.slug) ??
      protectedRedirectChangeError(existing, fields.redirectUrl) ??
      protectedPublishedChangeError(existing, fields.published);
    if (fixed) refuse(fixed);
    const changeId = fields.slug !== undefined && fields.slug !== existing.slug ? randomUUID() : undefined;
    if (changeId && fields.slug) await removeForwarding(tx, fields.slug, existing.slug, ctx, changeId);
    await requirePageFits(tx, { ...existing, ...fields, customThemeId: fields.customThemeId });

    const page = await tx.page.update({
      where: { id },
      data: { ...fields, headerContent: serializeHeaderContent(headerContent), updatedBy: actorEmail },
    });
    await recordAuditLog(tx, {
      entityType: "Page",
      entityId: id,
      action: "update",
      before: pageSnapshot(existing),
      after: pageSnapshot(page),
      actorEmail,
      changeId,
    });
    // Nobody can have a link to a page that was never public.
    if (changeId && existing.published) await leaveForwarding(tx, existing, page.slug, ctx, changeId);
    return page;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("Page", id, "Page");
}
