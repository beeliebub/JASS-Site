import { changedFields } from "@/lib/audit-log-summary";

/** One line of the site's history, as GET /api/audit-log hands it out. */
export type Entry = {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  before: string | null;
  after: string | null;
  actorEmail: string | null;
  createdAt: string;
  /** Shared by everything that was changed in one go, which is then also undone in one go. */
  changeId: string | null;
  /** The page it is on, unless that no longer exists. */
  pageSlug: string | null;
  pageTitle: string | null;
  whyNotUndoable: string | null;
};

/** What was changed in one go: never empty, and mostly a single entry. */
export type Change = Entry[];

/** Works something out only once for every entry: a search goes through hundreds of them with every letter. */
export function remembered<Value>(workOut: (entry: Entry) => Value): (entry: Entry) => Value {
  const known = new WeakMap<Entry, { value: Value }>();
  return (entry) => {
    const answer = known.get(entry) ?? { value: workOut(entry) };
    known.set(entry, answer);
    return answer.value;
  };
}

export const fieldsOf = remembered(changedFields);

/**
 * Puts together what was changed in one go. With a kind chosen, `oneByOne`, every entry stands for itself: the others
 * of its change are not in the list, so a common line would count too few and undo more than it says.
 */
export function changesOf(entries: Entry[], oneByOne: boolean, hasOlder: boolean): Change[] {
  if (oneByOne) return entries.map((entry) => [entry]);
  const changes: Change[] = [];
  for (const entry of entries) {
    const last = changes.at(-1);
    if (entry.changeId !== null && last?.[0].changeId === entry.changeId) last.push(entry);
    else changes.push([entry]);
  }
  // The rest of the last one may not be loaded yet.
  if (hasOlder && changes.length > 1 && changes.at(-1)?.[0].changeId) changes.pop();
  return changes;
}

const DAY = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });
const TIME = new Intl.DateTimeFormat("en-US", { timeStyle: "short" });

/** "December 23, 2026", where the reader is. */
export const dayOf = (moment: string | number | Date) => DAY.format(new Date(moment));
export const timeOf = (moment: string | number | Date) => TIME.format(new Date(moment));

/** Changes that are sorted by time, under the day they were made on. */
export function byDay(changes: Change[]): { day: string; changes: Change[] }[] {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const names: Record<string, string> = { [dayOf(new Date())]: "Today", [dayOf(yesterday)]: "Yesterday" };

  const days: { day: string; changes: Change[] }[] = [];
  for (const change of changes) {
    const date = dayOf(change[0].createdAt);
    const day = names[date] ?? date;
    const last = days.at(-1);
    if (last?.day === day) last.changes.push(change);
    else days.push({ day, changes: [change] });
  }
  return days;
}

const keyOf = ({ entityType, entityId }: Entry) => `${entityType} ${entityId}`;

/** For everything the entries are about, the last thing that happened to it. */
export function latestOf(entries: Entry[]): Map<string, Entry> {
  const latest = new Map<string, Entry>();
  for (const entry of entries) {
    const known = latest.get(keyOf(entry));
    if (!known || known.createdAt < entry.createdAt) latest.set(keyOf(entry), entry);
  }
  return latest;
}

/** What has become of an entry, or null if it still counts. By an undo or by hand: that makes no difference to what is there now. */
function undoneBy(entry: Entry, latest: Map<string, Entry>): string | null {
  const last = latest.get(keyOf(entry)) ?? entry;
  if (last.createdAt <= entry.createdAt) return null;
  if (entry.action === "delete") return last.action === "delete" ? null : "Brought back since";
  if (last.action === "delete") return "Deleted since";
  if (entry.action === "create") return null;

  const changed = fieldsOf(entry).map(({ field }) => field);
  const stillDifferent = changedFields({ ...entry, after: last.after }).some(({ field }) => changed.includes(field));
  return stillDifferent || !isUndoable(entry) ? null : "Undone since";
}

/** The undos among the entries, by the change each of them takes back. The `changeId` of an undo begins with that (lib/audit-undo.ts). */
export function undosIn(entries: Entry[]): Map<string, Change> {
  const undos = new Map<string, Change>();
  for (const change of changesOf([...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), false, false)) {
    const takesBack = change[0].changeId?.match(/^undo:[^:]+:\d+/)?.[0];
    if (takesBack && !undos.has(takesBack)) undos.set(takesBack, change);
  }
  return undos;
}

/** Whether an entry comes from undoing another change. */
export const isUndo = ({ changeId }: Entry) => changeId?.startsWith("undo:") ?? false;

/** Whether a change has been undone, and that not undone in turn. */
function isTakenBack(change: Change, undos: Map<string, Change>): boolean {
  const undo = undos.get(`undo:${change[0].id}:${change.length}`);
  return undo !== undefined && !isTakenBack(undo, undos);
}

export function undoneSince(change: Change, latest: Map<string, Entry>, undos: Map<string, Change>): string | null {
  const marks = change.map((entry) => undoneBy(entry, latest));
  // What there is now can come from a change after the undo, so the undo itself counts too.
  if (marks.includes(null)) return isTakenBack(change, undos) ? "Undone since" : null;
  return marks.length === 1 ? marks[0] : "Undone since";
}

/** The history notes that a password was changed, but never what it was. */
const isPasswordOnly = (entry: Entry) => {
  if (entry.entityType !== "User" || entry.action !== "update") return false;
  const fields = fieldsOf(entry);
  return fields.length === 1 && fields[0].field === "password";
};

/** The file goes for good with the picture or pack it belongs to. Without it there is nothing to bring back. */
const isFileGone = ({ entityType, action }: Entry) => action === "delete" && (entityType === "UploadedImage" || entityType === "ResourcePack");

const isUndoable = (entry: Entry) => entry.whyNotUndoable === null && !isPasswordOnly(entry);

export function whyNotUndoable(change: Change): string | null {
  if (change.some(isPasswordOnly)) return "This can’t be undone, because passwords are never kept. Under Admin > Accounts an owner or developer can set a new one.";
  if (change.some(isFileGone)) return "This can’t be undone, because the file was deleted too. Upload it again instead.";
  return change.find((entry) => entry.whyNotUndoable)?.whyNotUndoable ?? null;
}
