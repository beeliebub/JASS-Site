/**
 * What an account may do. No Prisma or next-auth import here, so that code
 * that only needs these rules, in the browser or in the panel's routes, does
 * not drag in what those packages bring with them.
 */

/** From the most rights to the fewest. */
export const ROLES = ["OWNER", "DEVELOPER", "ADMIN"] as const;

type AnyRole = string | undefined | null;

/**
 * Accounts, wiki keys, backups and the lock on all changes. A developer may do
 * all that an owner may. The one difference is that the site always keeps an
 * OWNER, so comparing with "OWNER" is only right where that rule is checked.
 */
export function isOwnerRole(role: AnyRole): boolean {
  return role === "OWNER" || role === "DEVELOPER";
}

/** Whoever may edit the site, which every role may. */
export function isAdminRole(role: AnyRole): boolean {
  return role === "ADMIN" || isOwnerRole(role);
}

/** The role as the server panel knows it: it has no name for a developer, who has the rights of an owner there too. */
export function panelRole(role: (typeof ROLES)[number]): "OWNER" | "ADMIN" {
  return isOwnerRole(role) ? "OWNER" : "ADMIN";
}
