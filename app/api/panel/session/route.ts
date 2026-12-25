import { getToken } from "next-auth/jwt";
import { apiError, apiSuccess, internalError, unauthorized } from "@/lib/api-response";
import { isLoopbackHost, noStore } from "@/lib/panel-gate";
import { prisma } from "@/lib/prisma";
import { isAdminRole, panelRole } from "@/lib/roles";
import { passwordStamp } from "@/lib/session-user";

export const dynamic = "force-dynamic";

/** The session cookie's content, without looking anything up. Its name depends
 * on whether the site is served over HTTPS. */
async function sessionToken(req: Request) {
  const secret = process.env.AUTH_SECRET;
  return (await getToken({ req, secret, secureCookie: true })) ?? (await getToken({ req, secret, secureCookie: false }));
}

export async function GET(request: Request) {
  if (!isLoopbackHost(request)) {
    return noStore(apiError(404, "not_found", "Not found."));
  }

  try {
    // Not auth(): an error in there comes out as "not signed in", and the
    // panel sends people to the sign-in page for that. Here the cookie only
    // says who it is, and the one lookup below decides.
    const token = await sessionToken(request);
    if (!token?.id) return noStore(unauthorized());

    const row = await prisma.user.findUnique({
      where: { id: token.id },
      select: { id: true, email: true, name: true, role: true, passwordHash: true },
    });
    if (!row || passwordStamp(row.passwordHash) !== token.passwordStamp) return noStore(unauthorized());
    const { passwordHash: _passwordHash, ...user } = row;
    if (!isAdminRole(user.role)) {
      return noStore(apiError(403, "forbidden", "This account cannot access the server panel."));
    }

    // Keep role in the identity response so the daemon can distinguish owners, who manage panel capability grants.
    return noStore(apiSuccess({ user: { ...user, role: panelRole(user.role) } }));
  } catch (error) {
    return noStore(internalError(error, "checking a session for the panel"));
  }
}

