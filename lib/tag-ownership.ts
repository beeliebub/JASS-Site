import type { Prisma } from "@/app/generated/prisma/client";
import { refuse } from "@/lib/audit-entities";

/** The tags with these ids, for connecting them to a post. An id that belongs
 * to no tag means that somebody has deleted it since the form was opened. */
export async function requireTags(tx: Prisma.TransactionClient, ids: string[]): Promise<{ id: string }[]> {
  const tags = await tx.tag.findMany({ where: { id: { in: ids } }, select: { id: true } });
  if (tags.length !== new Set(ids).size) refuse("One of the chosen tags no longer exists. Reload the page and choose again.");
  return tags;
}
