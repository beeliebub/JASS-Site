import { z } from "zod";
import { internalError, notFound, unauthorized } from "@/lib/api-response";
import { storeChange } from "@/lib/audit-entities";
import { newestFirst, undoChange, undoSince } from "@/lib/audit-undo";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { undoDenied, undoResponse } from "@/lib/undo-response";

const undoSeveralSchema = z.union([
  z.strictObject({ changeId: z.string().min(1), confirm: z.boolean().default(false) }),
  z.strictObject({ actor: z.string().min(1), since: z.iso.datetime({ offset: true }) }),
]);

/**
 * Undoes several entries at once: either all of one change, or everything
 * somebody has changed since a point in time.
 */
export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();

  const body = await readBody(req, undoSeveralSchema);
  if (body instanceof Response) return body;

  if ("changeId" in body) {
    const entries = await prisma.auditLogEntry.findMany({ where: { changeId: body.changeId }, orderBy: newestFirst });
    if (entries.length === 0) return notFound("Change");
    const denied = await undoDenied(entries);
    if (denied) return denied;
    return undoResponse(async (ctx) => ({
      undone: await storeChange(ctx, (tx, ctx) => undoChange(tx, entries, ctx, { confirmed: body.confirm })),
    }));
  }

  const where = { actorEmail: body.actor, createdAt: { gte: new Date(body.since) } };
  const entries = await prisma.auditLogEntry.findMany({ where, orderBy: newestFirst, select: { id: true, changeId: true, entityType: true } });
  if (entries.length === 0) return notFound("Change");
  // Who may undo a change of the settings depends on which of them it was.
  const settings = await prisma.auditLogEntry.findMany({ where: { ...where, entityType: "SiteSettings" } });
  const denied = await undoDenied([...entries.filter(({ entityType }) => entityType !== "SiteSettings"), ...settings]);
  // Every change is taken back for itself, so some may be stored when one fails.
  return denied ?? undoResponse((ctx) => undoSince(entries, ctx), internalError);
}
