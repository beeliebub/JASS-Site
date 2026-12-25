import bcrypt from "bcrypt";
import { unauthorized } from "@/lib/api-response";
import { PASSWORD_CHANGED, recordAuditLog, userSnapshot } from "@/lib/audit-log";
import { getSessionUser } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { checkOwnPassword } from "@/lib/own-password";
import { readBody } from "@/lib/request-body";
import { changePasswordSchema } from "@/lib/validation/users";

/**
 * Changes the password of whoever is signed in, and only theirs: the account
 * comes from the session, never from the request. Every session opened with
 * the old password ends with it (lib/session-user.ts), this one included, so
 * the form signs in again right away.
 */
export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user?.id) return unauthorized();
  const { id } = user;

  const body = await readBody(req, changePasswordSchema);
  if (body instanceof Response) return body;
  const refused = await checkOwnPassword(id, body.currentPassword);
  if (refused) return refused;
  const passwordHash = await bcrypt.hash(body.newPassword, 12);

  return changeResponse("User", async (tx) => {
    const existing = await tx.user.findUnique({ where: { id } });
    if (!existing) return null;

    await tx.user.update({ where: { id }, data: { passwordHash } });
    await recordAuditLog(tx, {
      entityType: "User",
      entityId: id,
      action: "update",
      before: userSnapshot(existing),
      after: { ...userSnapshot(existing), ...PASSWORD_CHANGED },
      actorEmail: existing.email,
    });
    return { ok: true };
  });
}
