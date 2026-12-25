import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiError, apiSuccess, notFound, notSaved, validationError } from "@/lib/api-response";
import { moveWithHistory, RefusedError, removeWithHistory, storeChange, type HistoryContext } from "@/lib/audit-entities";
import type { AuditEntityType, TxClient } from "@/lib/audit-log";
import { getSessionUser } from "@/lib/auth-guard";
import type { Direction } from "@/lib/ordering";

/**
 * What every route that changes something has in common once it knows who is
 * asking and what for: one transaction, and an answer.
 *
 * Everything a change depends on (does it exist, is the name free, what did it
 * look like before) is read inside `change`, through its transaction client.
 * All requests share one database connection, so an answer read before the
 * transaction may be out of date in it, and a write outside of any transaction
 * can be undone by the failure of somebody else's.
 *
 * `change` returns what the caller gets back, or null if the thing it is about
 * doesn't exist, calls `refuse()` with a reason for anything else, and lets the
 * error of a schema through where the request could only be checked in there.
 */
export async function changeResponse<T extends object>(
  name: string,
  change: (tx: TxClient, ctx: HistoryContext) => Promise<T | null>,
  init?: { status?: number },
): Promise<Response> {
  try {
    const user = await getSessionUser();
    const result = await storeChange({ actorEmail: user?.email, actorId: user?.id }, change);
    if (result === null) return notFound(name);
    // Changes show up in menus, lists and lookups all over the site, and every
    // page is rendered on request anyway: this only empties the browsers' caches.
    revalidatePath("/", "layout");
    return apiSuccess(result, init);
  } catch (error) {
    if (error instanceof RefusedError) return apiError(409, error.code, error.message);
    if (error instanceof z.ZodError) return validationError(error);
    return notSaved(error, `changing: ${name}`);
  }
}

export function deletedResponse(entityType: AuditEntityType, id: string, name: string): Promise<Response> {
  return changeResponse(name, async (tx, ctx) => ((await removeWithHistory(tx, entityType, id, ctx)) ? { id } : null));
}

/** Body of a PUT that moves something by one place. */
export const moveSchema = z.strictObject({ move: z.enum(["up", "down"]) });

/** Answers with the ids of the whole list in their new sequence. */
export function movedResponse(entityType: AuditEntityType, id: string, move: Direction, name: string): Promise<Response> {
  return changeResponse(name, async (tx, ctx) => {
    const ids = await moveWithHistory(tx, entityType, id, move, ctx);
    return ids && { ids };
  });
}
