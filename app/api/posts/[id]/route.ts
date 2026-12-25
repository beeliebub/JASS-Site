import { editingDisabled, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { postSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireUnchanged, revisionOf } from "@/lib/revision";
import { requireTags } from "@/lib/tag-ownership";
import { postUpdateSchema } from "@/lib/validation/content";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, postUpdateSchema);
  if (body instanceof Response) return body;
  const { tagIds, basedOn, ...fields } = body;

  return changeResponse("Post", async (tx, { actorEmail }) => {
    const existing = await tx.post.findUnique({ where: { id }, include: { tags: true } });
    if (!existing) return null;
    if (fields.slug && (await tx.post.findFirst({ where: { slug: fields.slug, id: { not: id } } }))) {
      refuse(`A post with slug "${fields.slug}" already exists.`);
    }

    const post = await tx.post.update({
      where: { id },
      // `set`, not `connect`: the request names all tags the post has from now on.
      data: { ...fields, ...(tagIds ? { tags: { set: await requireTags(tx, tagIds) } } : {}) },
      include: { tags: true },
    });
    const [before, after] = [postSnapshot(existing), postSnapshot(post)];
    requireUnchanged({ stored: before, next: after, basedOn });
    await recordAuditLog(tx, { entityType: "Post", entityId: id, action: "update", before, after, actorEmail });
    return { ...post, revision: revisionOf(after) };
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("Post", id, "Post");
}
