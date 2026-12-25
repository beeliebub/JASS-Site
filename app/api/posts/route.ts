import { editingDisabled, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { postSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireTags } from "@/lib/tag-ownership";
import { postCreateSchema } from "@/lib/validation/content";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, postCreateSchema);
  if (body instanceof Response) return body;
  const { tagIds, ...fields } = body;

  return changeResponse(
    "Post list",
    async (tx, { actorEmail }) => {
      if (!(await tx.block.findFirst({ where: { id: fields.blockId, type: "postList" } }))) return null;
      if (await tx.post.findUnique({ where: { slug: fields.slug } })) refuse(`A post with slug "${fields.slug}" already exists.`);

      const post = await tx.post.create({
        data: { ...fields, tags: { connect: await requireTags(tx, tagIds) } },
        include: { tags: true },
      });
      await recordAuditLog(tx, { entityType: "Post", entityId: post.id, action: "create", before: null, after: postSnapshot(post), actorEmail });
      return post;
    },
    { status: 201 },
  );
}
