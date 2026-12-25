import bcrypt from "bcrypt";
import { badRequest, rateLimited, unauthorized } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";

/** Null if `password` is the one of the account that is signed in, else the
 * answer that refuses the request. Being signed in alone isn't enough for
 * changes that could lock the real person out. */
export async function checkOwnPassword(userId: string, password: string): Promise<Response | null> {
  const rateLimitKey = `own-password:${userId}`;
  if (!checkRateLimit(rateLimitKey)) return rateLimited("Too many attempts. Try again in 15 minutes.");

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user) return unauthorized();
  if (!(await bcrypt.compare(password, user.passwordHash))) return badRequest("Your current password is not correct.");

  resetRateLimit(rateLimitKey);
  return null;
}
