import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, conflict, editingDisabled, notSaved, unauthorized } from "@/lib/api-response";
import { RefusedError, type HistoryContext } from "@/lib/audit-entities";
import { OWNER_ONLY_AUDIT_ENTITY_TYPES } from "@/lib/audit-entity-types";
import type { AuditLogEntryRow } from "@/lib/audit-log";
import { ChangedSinceError } from "@/lib/audit-undo";
import { getSessionUser, requireEditingEnabled, requireOwner } from "@/lib/auth-guard";
import { OWNER_ONLY_SETTINGS } from "@/lib/validation/site-settings";

/** What the routes that undo something from the history have in common. */

function fieldsOf(json: string | null | undefined): Record<string, unknown> {
  try {
    const value: unknown = json ? JSON.parse(json) : null;
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** What decides who may undo an entry. The states matter only for the settings. */
type Undoable = Pick<AuditLogEntryRow, "entityType"> & Partial<Pick<AuditLogEntryRow, "before" | "after">>;

/** Whether undoing this entry would change a setting that only an OWNER may
 * change. A side that doesn't mention the setting (an entry from before it
 * existed) leaves it at its default. */
function changesOwnerOnlySetting(entry: Undoable): boolean {
  if (entry.entityType !== "SiteSettings") return false;
  const [before, after] = [fieldsOf(entry.before), fieldsOf(entry.after)];
  const defaults = { editingEnabled: true, wikiHouseRules: null };
  return OWNER_ONLY_SETTINGS.some((name) => (before[name] ?? defaults[name]) !== (after[name] ?? defaults[name]));
}

/**
 * Undoing writes without passing the route of whatever it changes, so the
 * limits of those routes are repeated here: accounts, wiki keys and the
 * owner's own settings are for an OWNER, who can change them even while
 * editing is locked. Everything else is content and locked with the site.
 */
export async function undoDenied(entries: Undoable[]): Promise<Response | null> {
  const isOwnerOnly = (entry: Undoable) =>
    OWNER_ONLY_AUDIT_ENTITY_TYPES.includes(entry.entityType) || changesOwnerOnlySetting(entry);

  if (entries.some(isOwnerOnly) && !(await requireOwner())) return unauthorized("Only an owner or developer can do this.");
  if (!entries.every(isOwnerOnly) && !(await requireEditingEnabled())) return editingDisabled();
  return null;
}

/** What an undo answers: `notes` tells what couldn't come back along with the rest. */
export async function undoResponse<T extends object>(undo: (ctx: HistoryContext) => Promise<T>, failed = notSaved): Promise<Response> {
  try {
    const user = await getSessionUser();
    const notes: string[] = [];
    const result = await undo({ actorEmail: user?.email, actorId: user?.id, notes });
    revalidatePath("/", "layout");
    return apiSuccess({ ...result, notes: [...new Set(notes)] });
  } catch (error) {
    if (error instanceof ChangedSinceError) return apiError(409, "changed_since", error.message);
    if (error instanceof RefusedError) return conflict(error.message);
    return failed(error, "undoing a change");
  }
}
