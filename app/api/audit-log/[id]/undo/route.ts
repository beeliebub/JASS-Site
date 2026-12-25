import { z } from "zod";
import { notFound, unauthorized } from "@/lib/api-response";
import { storeChange } from "@/lib/audit-entities";
import { undoChange } from "@/lib/audit-undo";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { undoDenied, undoResponse } from "@/lib/undo-response";

const undoSchema = z.object({ confirm: z.boolean().default(false) });

/** Undoes a single entry. Answers `changed_since` if that would discard a
 * later change, until the request says `{ "confirm": true }`. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();

  const { id } = await params;
  const body = await readBody(req, undoSchema);
  if (body instanceof Response) return body;

  // Entries never change, so this one can be read before the transaction.
  const entry = await prisma.auditLogEntry.findUnique({ where: { id } });
  if (!entry) return notFound("Entry");
  const denied = await undoDenied([entry]);
  if (denied) return denied;

  return undoResponse(async (ctx) => ({
    undone: await storeChange(ctx, (tx, ctx) => undoChange(tx, [entry], ctx, { confirmed: body.confirm })),
  }));
}
