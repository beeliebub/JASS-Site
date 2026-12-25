import bcrypt from "bcrypt";
import { apiSuccess, internalError, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { recordAuditLog, userSnapshot } from "@/lib/audit-log";
import { requireOwner } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { userCreateSchema } from "@/lib/validation/users";

const userSelect = { id: true, email: true, name: true, role: true, createdAt: true } as const;

// Every handler in app/api/users/** starts with requireOwner() -- ADMIN
// accounts must never reach user-management, no exceptions.
export async function GET() {
  if (!(await requireOwner())) return unauthorized();

  try {
    const users = await prisma.user.findMany({ select: userSelect, orderBy: { createdAt: "asc" } });
    return apiSuccess(users);
  } catch (error) {
    return internalError(error, "listing the accounts");
  }
}

export async function POST(req: Request) {
  if (!(await requireOwner())) return unauthorized();

  const body = await readBody(req, userCreateSchema);
  if (body instanceof Response) return body;
  const { password, ...fields } = body;
  const email = fields.email.toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);

  return changeResponse(
    "User",
    async (tx, { actorEmail }) => {
      if (await tx.user.findUnique({ where: { email }, select: { id: true } })) {
        refuse(`There already is an account with the e-mail address "${email}".`);
      }
      const user = await tx.user.create({ data: { ...fields, email, passwordHash }, select: userSelect });
      await recordAuditLog(tx, { entityType: "User", entityId: user.id, action: "create", before: null, after: userSnapshot(user), actorEmail });
      return user;
    },
    { status: 201 },
  );
}
