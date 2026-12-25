import { apiSuccess, editingDisabled, internalError, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { recordAuditLog, tagSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { tagCreateSchema } from "@/lib/validation/content";

/** For the tag pickers in edit mode. */
export async function GET() {
  if (!(await requireAdmin())) return unauthorized();

  try {
    return apiSuccess(await prisma.tag.findMany({ orderBy: { name: "asc" } }));
  } catch (error) {
    return internalError(error, "listing the tags");
  }
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, tagCreateSchema);
  if (body instanceof Response) return body;

  return changeResponse(
    "Tag",
    async (tx, { actorEmail }) => {
      if (await tx.tag.findUnique({ where: { name: body.name } })) refuse(`There already is a tag named “${body.name}”.`);

      const created = await tx.tag.create({ data: body });
      await recordAuditLog(tx, { entityType: "Tag", entityId: created.id, action: "create", before: null, after: tagSnapshot(created), actorEmail });
      return created;
    },
    { status: 201 },
  );
}
