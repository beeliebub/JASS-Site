import { randomUUID } from "node:crypto";
import { setImmediate as otherRequests } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { Prisma } from "@/app/generated/prisma/client";
import {
  describeEntity,
  OUTDATED,
  refuse,
  RefusedError,
  removeWithHistory,
  storeChange,
  type HistoryContext,
  type JsonObject,
} from "@/lib/audit-entities";
import { recordAuditLog, type AuditEntityType, type AuditLogEntryRow, type TxClient } from "@/lib/audit-log";
import { summarizeAuditEntry } from "@/lib/audit-log-summary";
import { closeGaps, moveTo, putBack } from "@/lib/ordering";
import { countMissingImages } from "@/lib/uploads";

/**
 * Taking back changes from the history.
 *
 * Undoing puts back what an entry itself changed and nothing else: whatever
 * was edited since, in other fields of the same row, stays. A deletion brings
 * back everything that disappeared with it, in its old place. The undo is an
 * entry of its own, with the state before and after as it really was, so it
 * can be undone too.
 */

/** The sequence in which entries are undone. */
export const newestFirst = [{ createdAt: "desc" as const }, { id: "desc" as const }];

/** Undoing would also discard something that was changed after the entry.
 * Thrown unless the person has already agreed to that. */
export class ChangedSinceError extends Error {}

/** Things already are the way undoing would make them. */
class NothingToUndoError extends RefusedError {}

function nothingToUndo(message: string): never {
  throw new NothingToUndoError(message);
}

/** Fields that only make sense together: if an entry changed one of them,
 * undoing it restores them all. */
const LINKED_FIELDS = [
  ["theme", "customThemeId"],
  ["href", "pageId"],
  ["headers", "rows"],
  ["src", "alt"],
  ["renderMode", "htmlTemplate", "fields"],
];

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The shape a value has after being stored: no `undefined`, dates as text. */
function asStored(snapshot: JsonObject): JsonObject {
  return JSON.parse(JSON.stringify(snapshot)) as JsonObject;
}

function storedSnapshot(json: string | null): JsonObject {
  let value: unknown = null;
  try {
    value = JSON.parse(json ?? "null");
  } catch {
    // Text that can't be read holds no state either.
  }
  return isJsonObject(value) ? value : refuse("This entry holds no earlier state to go back to.");
}

/**
 * `current` with the values from `before` in every field the entry changed.
 * Nested objects such as `Block.data` are treated the same way, field by
 * field. `lost` names the fields that somebody has changed again since.
 */
function restoreChanged(current: JsonObject, before: JsonObject, after: JsonObject): { target: JsonObject; lost: string[] } {
  const target = { ...current };
  const lost: string[] = [];
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  const changed = fields.filter((field) => !isDeepStrictEqual(before[field], after[field]));
  const linked = LINKED_FIELDS.filter((group) => group.some((field) => changed.includes(field))).flat();

  for (const field of fields.filter((name) => changed.includes(name) || linked.includes(name))) {
    const [is, was, became] = [current[field], before[field], after[field]];
    if (isJsonObject(is) && isJsonObject(was) && isJsonObject(became)) {
      const nested = restoreChanged(is, was, became);
      target[field] = nested.target;
      lost.push(...nested.lost);
      continue;
    }
    // A place in a list shifts whenever a neighbor comes or goes.
    if (field !== "order" && !isDeepStrictEqual(is, became) && !isDeepStrictEqual(is, was)) lost.push(field);
    if (was === undefined) delete target[field];
    else target[field] = was;
  }
  return { target, lost };
}

type UndoOptions = {
  /** The person has seen that later changes will be lost, and agreed. */
  confirmed?: boolean;
  changeId: string;
};

const NOT_UNDOABLE = "This kind of change can't be undone.";

/** Why an entry can never be undone, or null if it is worth trying. */
export function whyNotUndoable({ entityType, action }: Pick<AuditLogEntryRow, "entityType" | "action">): string | null {
  try {
    const { remove, create, update, impossible } = describeEntity(entityType);
    const possible = { create: remove, delete: create, update }[action];
    return possible ? null : (impossible ?? NOT_UNDOABLE);
  } catch (error) {
    if (error instanceof RefusedError) return error.message;
    throw error;
  }
}

/** A picture is only deleted when nothing shows it, so an older state may show one that is gone. */
async function noteMissingImages(tx: TxClient, ctx: HistoryContext, restored: unknown, replaced: unknown = null) {
  const missing = await countMissingImages(tx, restored);
  if (missing <= (await countMissingImages(tx, replaced))) return;
  ctx.notes?.push(missing === 1 ? "A picture in it has been deleted since. Choose another one there." : `${missing} pictures in it have been deleted since. Choose others there.`);
}

/** Undoes one entry and records that as a new one. */
async function undoAuditEntry(
  tx: TxClient,
  entry: AuditLogEntryRow,
  ctx: HistoryContext,
  { confirmed = false, changeId }: UndoOptions,
): Promise<void> {
  const entity = describeEntity(entry.entityType);
  const entityType = entry.entityType as AuditEntityType;
  const { entityId: id } = entry;
  const loadWhole = entity.loadWhole ?? entity.load;
  const notUndoable = () => refuse(entity.impossible ?? NOT_UNDOABLE);

  switch (entry.action) {
    case "create": {
      const whole = await loadWhole(tx, id);
      if (!whole) return nothingToUndo("This is already gone.");
      if (!entity.remove) return notUndoable();

      const { order: _now, ...current } = asStored(whole);
      const { order: _then, ...created } = storedSnapshot(entry.after);
      if (!confirmed && !isDeepStrictEqual(current, created)) {
        throw new ChangedSinceError("This has been changed since it was made. Undoing removes it with everything that is in it now.");
      }
      await removeWithHistory(tx, entityType, id, ctx, changeId);
      return;
    }

    case "delete": {
      if (!entity.create) return notUndoable();
      if (await entity.load(tx, id)) return nothingToUndo("This has already been brought back.");

      const { above, ...snapshot } = storedSnapshot(entry.before);
      await entity.create(tx, id, snapshot, ctx);
      const list = entity.list?.(snapshot);
      if (list) await putBack(tx, list, id, { above, order: snapshot.order });
      await noteMissingImages(tx, ctx, snapshot);

      await recordAuditLog(tx, {
        entityType,
        entityId: id,
        action: "create",
        before: null,
        after: await loadWhole(tx, id),
        actorEmail: ctx.actorEmail,
        changeId,
      });
      return;
    }

    case "update": {
      const loaded = await entity.load(tx, id);
      if (!loaded) return refuse("This no longer exists. Undo its deletion first.");
      if (!entity.update) return notUndoable();

      const current = asStored(loaded);
      const { target, lost } = restoreChanged(current, storedSnapshot(entry.before), storedSnapshot(entry.after));
      if (isDeepStrictEqual(target, current)) {
        return nothingToUndo("Nothing to undo: it is already the way it was, or this entry only notes something the history never keeps, such as a password.");
      }
      if (!confirmed && lost.length > 0) {
        throw new ChangedSinceError("The same text or setting has been changed again since. Undoing brings back the older version and drops the later one.");
      }

      await entity.update(tx, id, target, ctx, current);
      const [from, to] = [entity.list?.(current), entity.list?.(target)];
      if (from && to) {
        const movedList = from.parentId !== to.parentId;
        if (movedList) await closeGaps(tx, from);
        if (movedList || target.order !== current.order) await moveTo(tx, to, id, Number(target.order));
      }
      await noteMissingImages(tx, ctx, target, current);
      await recordAuditLog(tx, {
        entityType,
        entityId: id,
        action: "update",
        before: current,
        after: await entity.load(tx, id),
        actorEmail: ctx.actorEmail,
        changeId,
      });
      return;
    }

    default:
      return refuse(`Unknown action "${entry.action}".`);
  }
}

/** What the database says about an entry, in words for the person who clicked. */
function inWords(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientValidationError) return new RefusedError(OUTDATED);
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return new RefusedError("Something else on the site has the same address, name or key by now. Change that first.");
  }
  return error;
}

/** How the `changeId` of an undo begins: with what it takes back. The number
 * tells a change of several parts from its newest part alone. */
const undoOf = (change: Pick<AuditLogEntryRow, "id">[]) => `undo:${change[0].id}:${change.length}:`;

/** Whether all of a change has been undone, and that not undone in turn. */
async function isUndone(tx: TxClient, change: Pick<AuditLogEntryRow, "id">[]): Promise<boolean> {
  const start = undoOf(change);
  const undos = await tx.auditLogEntry.findMany({
    where: { changeId: { gte: start, lt: `${start}~` } },
    orderBy: newestFirst,
    select: { id: true, changeId: true },
  });
  const last = undos.filter(({ changeId }) => changeId === undos[0].changeId);
  return last.length > 0 && !(await isUndone(tx, last));
}

/**
 * Undoes the entries of one change, given newest first, and returns how many
 * there were left to undo. Must run inside a transaction (`storeChange`) that
 * ends when this throws: half of a change would leave the page in a state
 * nobody ever made.
 */
export async function undoChange(
  tx: TxClient,
  entries: AuditLogEntryRow[],
  ctx: HistoryContext,
  { confirmed }: Pick<UndoOptions, "confirmed"> = {},
): Promise<number> {
  const changeId = undoOf(entries) + randomUUID();
  let undone = 0;
  let nothing: NothingToUndoError | undefined;
  for (const entry of entries) {
    try {
      await undoAuditEntry(tx, entry, ctx, { confirmed, changeId });
      undone += 1;
    } catch (error) {
      // What somebody has already taken back by hand must not keep the rest from being undone.
      if (!(error instanceof NothingToUndoError)) throw inWords(error);
      nothing = error;
    }
  }
  if (nothing && undone === 0) throw nothing;
  return undone;
}

export type LeftChange = { entryId: string; what: string; reason: string };

/**
 * Undoes many changes, given newest first, one after the other. A change that
 * can't be undone, or that somebody has built on since, is left alone and
 * reported: whoever worked on the page afterwards must not lose anything
 * without being asked. For the same reason a change that is undone already no
 * longer counts: if things look like it again, that is somebody else's work.
 *
 * All the work of a month may be more than the memory holds, and it takes a
 * while. So a change is only read when its turn comes, and whoever opens a page
 * in the meantime gets it between two of them.
 */
export async function undoSince(
  entries: Pick<AuditLogEntryRow, "id" | "changeId">[],
  ctx: HistoryContext,
): Promise<{ undone: number; left: LeftChange[] }> {
  let undone = 0;
  const left: LeftChange[] = [];
  const changes = new Map(entries.map(({ id, changeId }) => [changeId ?? id, changeId ? { changeId } : { id }]));
  for (const where of changes.values()) {
    let change: AuditLogEntryRow[] = [];
    try {
      await otherRequests();
      const notes: string[] = [];
      undone += await storeChange({ ...ctx, notes }, async (tx, ctx) => {
        change = await tx.auditLogEntry.findMany({ where, orderBy: newestFirst });
        return (await isUndone(tx, change)) ? 0 : undoChange(tx, change, ctx);
      });
      ctx.notes?.push(...notes);
    } catch (error) {
      if (error instanceof NothingToUndoError) continue;
      if (!(error instanceof RefusedError || error instanceof ChangedSinceError)) throw error;
      left.push({ entryId: change[0].id, what: summarizeAuditEntry(change[0]), reason: error.message });
    }
  }
  return { undone, left };
}
