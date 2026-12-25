import { createHash } from "node:crypto";
import type { PrismaClient, Role } from "@/app/generated/prisma/client";

type LiveSessionUser = {
  role: Role;
  email: string;
  name: string | null;
  /** See `passwordStamp`. */
  passwordStamp: string;
};

export type SessionUserLookupResult =
  | { status: "ok"; user: LiveSessionUser }
  | { status: "gone" }
  | { status: "unknown"; error: unknown };

/**
 * Changes whenever the password does, and says nothing about it. A session
 * carries the stamp of the password it was opened with and ends when the
 * account no longer has that one: changing a password is what people do when
 * they fear that somebody else is signed in.
 */
export function passwordStamp(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url");
}

export async function lookupSessionUser(
  client: Pick<PrismaClient, "user">,
  id: string,
): Promise<SessionUserLookupResult> {
  try {
    const user = await client.user.findUnique({
      where: { id },
      select: { role: true, email: true, name: true, passwordHash: true },
    });
    if (!user) return { status: "gone" };

    const { passwordHash, ...rest } = user;
    return { status: "ok", user: { ...rest, passwordStamp: passwordStamp(passwordHash) } };
  } catch (error) {
    return { status: "unknown", error };
  }
}
