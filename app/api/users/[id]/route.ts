import bcrypt from "bcrypt";
import { badRequest, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { PASSWORD_CHANGED, recordAuditLog, userSnapshot } from "@/lib/audit-log";
import { getSessionUser, requireOwner } from "@/lib/auth-guard";
import { changeResponse, deletedResponse } from "@/lib/change-response";
import { checkOwnPassword } from "@/lib/own-password";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { userUpdateSchema } from "@/lib/validation/users";

const userSelect = { id: true, email: true, name: true, role: true, createdAt: true } as const;

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireOwner())) return unauthorized();

  const { id } = await params;
  const body = await readBody(req, withSeen(userUpdateSchema));
  if (body instanceof Response) return body;
  const { was, password, currentPassword, ...fields } = body;

  // Whoever finds the browser of somebody signed in here open must not be able to take the account over.
  const user = await getSessionUser();
  if (user?.id === id && (password || fields.email)) {
    if (!currentPassword) return badRequest("Enter your current password to change your own e-mail address or password.");
    const refused = await checkOwnPassword(id, currentPassword);
    if (refused) return refused;
  }
  const passwordHash = password ? await bcrypt.hash(password, 12) : undefined;

  return changeResponse("User", async (tx, { actorEmail, actorId }) => {
    const existing = await tx.user.findUnique({ where: { id } });
    if (!existing) return null;
    requireSeen({ stored: existing, next: fields, was });

    const email = fields.email?.toLowerCase();
    if (email && (await tx.user.findFirst({ where: { email, id: { not: id } }, select: { id: true } }))) {
      refuse(`There already is an account with the e-mail address "${email}".`);
    }
    if (fields.role && fields.role !== existing.role) {
      if (actorId === id) refuse("You can't change your own role.");
      if (existing.role === "OWNER" && (await tx.user.count({ where: { role: "OWNER" } })) <= 1) {
        refuse("This is the last owner account. Make another owner first.");
      }
    }

    const updated = await tx.user.update({ where: { id }, data: { ...fields, email, passwordHash }, select: userSelect });
    await recordAuditLog(tx, {
      entityType: "User",
      entityId: id,
      action: "update",
      before: userSnapshot(existing),
      after: { ...userSnapshot(updated), ...(passwordHash ? PASSWORD_CHANGED : {}) },
      actorEmail,
    });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireOwner())) return unauthorized();

  const { id } = await params;
  return deletedResponse("User", id, "User");
}
