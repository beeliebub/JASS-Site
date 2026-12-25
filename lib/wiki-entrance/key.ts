import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

/**
 * The keys that open the wiki entrance (app/api/wiki/**).
 *
 * A key is a program's own credential, deliberately unrelated to accounts:
 * it carries no role, `lib/auth-guard.ts` has never heard of it, and no route
 * outside app/api/wiki/** looks at it. That separation, not a permission
 * check, is what keeps a key away from accounts, settings and other pages.
 */

const KEY_PREFIX = "jass_wiki_";
const KEY_RE = /^jass_wiki_[A-Za-z0-9_-]{43}$/;
const BEARER_RE = /^Bearer +(\S+)$/i;

// Often enough to tell an owner whether a key is still in use, without
// turning every read into a write.
const LAST_USED_RESOLUTION_MS = 60_000;

export type WikiKeyIdentity = { id: string; name: string };

/**
 * A plain SHA-256 is the right choice here, unlike for passwords: the input is
 * 256 random bits, so there is nothing to guess and nothing a slow hash would
 * slow down, and a deterministic one can be looked up through its index.
 */
export function hashWikiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** The caller shows `key` once and stores only `keyHash`. */
export function generateWikiKey(): { key: string; keyHash: string } {
  const key = `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { key, keyHash: hashWikiKey(key) };
}

/**
 * How a key signs its work in columns that otherwise hold an admin's e-mail
 * address (`AuditLogEntry.actorEmail`, `Page.updatedBy`). Key names cannot
 * contain "@" (see `wikiKeyCreateSchema`), so the label can never pass for one.
 */
export function wikiKeyActor(key: Pick<WikiKeyIdentity, "name">): string {
  return `wiki-key:${key.name}`;
}

async function noteUse(key: { id: string; lastUsedAt: Date | null }): Promise<void> {
  const now = new Date();
  if (key.lastUsedAt && now.getTime() - key.lastUsedAt.getTime() < LAST_USED_RESOLUTION_MS) return;

  try {
    // `updateMany` rather than `update`: the key may have been revoked a
    // moment ago, and that is not an error.
    await prisma.$transaction((tx) => tx.wikiKey.updateMany({ where: { id: key.id }, data: { lastUsedAt: now } }));
  } catch (error) {
    // Only the "last used" display goes stale; the request itself is fine.
    console.error("Could not record the use of a wiki key:", error);
  }
}

/**
 * Finds the live key a request was sent with, or null when there is none:
 * missing, malformed, unknown and revoked are deliberately one answer. A
 * database failure throws instead, because "could not check" must reach the
 * caller as a server error and never as "your key is wrong".
 */
export async function findWikiKey(request: Request): Promise<WikiKeyIdentity | null> {
  const presented = BEARER_RE.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!presented || !KEY_RE.test(presented)) return null;

  const row = await prisma.wikiKey.findUnique({
    where: { keyHash: hashWikiKey(presented) },
    select: { id: true, name: true, lastUsedAt: true },
  });
  if (!row) return null;

  await noteUse(row);
  return { id: row.id, name: row.name };
}
