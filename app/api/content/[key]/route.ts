import { editingDisabled, notFound, unauthorized } from "@/lib/api-response";
import { contentBlockSnapshot, recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { CONTENT_KEYS } from "@/lib/content-keys";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { contentBlockValueSchema } from "@/lib/validation/content";

export async function PUT(req: Request, { params }: { params: Promise<{ key: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { key } = await params;
  // A text nothing on the site reads would be stored forever without ever showing up.
  if (!(Object.values(CONTENT_KEYS) as string[]).includes(key)) return notFound("Content block");

  const body = await readBody(req, withSeen(contentBlockValueSchema));
  if (body instanceof Response) return body;

  return changeResponse("Content block", async (tx, { actorEmail }) => {
    const fields = { value: body.value, updatedBy: actorEmail };
    const existing = await tx.contentBlock.findUnique({ where: { key } });
    if (existing) requireSeen({ stored: existing, next: { value: body.value }, was: body.was });
    const saved = await tx.contentBlock.upsert({ where: { key }, create: { key, ...fields }, update: fields });
    await recordAuditLog(tx, {
      entityType: "ContentBlock",
      entityId: key,
      action: existing ? "update" : "create",
      before: existing && contentBlockSnapshot(existing),
      after: contentBlockSnapshot(saved),
      actorEmail,
    });
    return { key, value: saved.value };
  });
}
