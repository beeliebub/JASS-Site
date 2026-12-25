import { headers } from "next/headers";
import { auth } from "@/auth";
import { isAdminRole, isOwnerRole } from "@/lib/roles";
import { getSiteSettings } from "@/lib/site-settings";

/**
 * The session behind a request, unless a page of another site has sent it. The
 * cookie alone doesn't rule that out: browsers add it to whatever a page on a
 * related address posts here, such as a live map on a subdomain, and that page
 * could otherwise make an owner account as soon as an owner looks at the map.
 */
async function ownSession() {
  const session = await auth();
  const sent = await headers();
  // Every browser says where a change comes from. Other programs may leave that out, but they only have the cookies of whoever runs them.
  const origin = sent.get("origin");
  if (!session || origin === null || (URL.canParse(origin) && new URL(origin).host === sent.get("host"))) return session;
  console.warn(`Refused a request of ${session.user.email}, because it was sent by ${origin}, not by this site (${sent.get("host")}).`);
  return null;
}

/**
 * Shared contract between the mutation API routes and auth.
 * Real session check: a request is authorized only if there's a valid
 * session for a user with one of the roles in lib/roles.ts.
 */
export async function requireAdmin(): Promise<boolean> {
  const session = await ownSession();
  return isAdminRole(session?.user?.role);
}

/**
 * Server-side content-mutation gate. This is intentionally separate from
 * `requireAdmin()` so read-only admin routes and OWNER-only account/settings
 * operations can remain available while site editing is locked.
 */
export async function requireEditingEnabled(): Promise<boolean> {
  const settings = await getSiteSettings();
  return settings.editingEnabled;
}

/**
 * Gate for what only owners and developers may do, such as managing accounts
 * (`/api/users/**`) -- an ADMIN must never pass this check.
 */
export async function requireOwner(): Promise<boolean> {
  const session = await ownSession();
  return isOwnerRole(session?.user?.role);
}

/**
 * Returns the current session's user (id/email/role) for audit-trail
 * purposes (e.g. `ContentBlock.updatedBy`), or null if unauthenticated.
 */
export async function getSessionUser() {
  const session = await ownSession();
  return session?.user
    ? { id: session.user.id, email: session.user.email, role: session.user.role }
    : null;
}
