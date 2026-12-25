"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AuditPreviewModal, type AuditPreviewPayload } from "@/components/admin/audit-preview-modal";
import { ChangeItem, detailsButtonId } from "@/components/admin/changes/change-item";
import { byDay, changesOf, dayOf, fieldsOf, latestOf, undoneSince, undosIn, type Change, type Entry } from "@/components/admin/changes/history";
import { UndoSeveral } from "@/components/admin/changes/undo-several";
import { useHistory, type Filter } from "@/components/admin/changes/use-history";
import { countOf, mentions, nameActor, undoneText, undoWording, type Names } from "@/components/admin/changes/wording";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { LockedNotice } from "@/components/admin/locked-notice";
import { AdminPage, AdminSection, EmptyNote, ItemList, Notice } from "@/components/admin/page-parts";
import { useToast } from "@/components/admin/toast";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { SelectField, TextField } from "@/components/ui/field";
import { ApiError, callApi, messageOf } from "@/lib/api-client";
import { OWNER_ONLY_AUDIT_ENTITY_TYPES, type AuditEntityType } from "@/lib/audit-entity-types";
import { capitalized, ENTITY_LABELS } from "@/lib/audit-log-summary";
import { OWNER_ONLY_SETTINGS } from "@/lib/validation/site-settings";

/** The line that says what a search has found. It takes the focus where the button that had it is gone. */
const FOUND_ID = "changes-found";

/** What an owner can change on a locked site can be undone there too: accounts, keys and the settings of undoDenied (lib/undo-response.ts), one of which is the lock. */
const neverLocked = (entry: Entry) => OWNER_ONLY_AUDIT_ENTITY_TYPES.includes(entry.entityType) || (entry.entityType === "SiteSettings" && fieldsOf(entry).some(({ field }) => OWNER_ONLY_SETTINGS.some((name) => name === field)));

/** /admin/audit-log. `viewer` is the e-mail address of whoever is looking at it. */
export function AuditLogAdmin({ viewer, names, kinds, initialFilter }: { viewer: string; names: Names; kinds: AuditEntityType[]; initialFilter: Filter }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { showError, showSuccess } = useToast();
  const { editingEnabled } = useEditMode();
  const [filter, setFilter] = useState(initialFilter);
  const [search, setSearch] = useState("");
  const [actors, setActors] = useState(initialFilter.actor ? [initialFilter.actor] : []);
  const [preview, setPreview] = useState<AuditPreviewPayload | null>(null);
  /** The change that is being undone right now, by its first entry. */
  const [undoing, setUndoing] = useState<string | null>(null);
  const [undoingSeveral, setUndoingSeveral] = useState(false);
  const { history, isCurrent, problem, loading, refresh, loadOlder } = useHistory(filter);
  const focusAfter = useFocusAfter(history);

  const words = search.trim().toLowerCase();
  const matching = (list: Change[]) => (words ? list.filter((change) => mentions(change, words, names)) : list);
  const nameOf = (actor: string | null) => nameActor(actor, viewer, names);
  const hasOlder = history !== null && history.pages < history.totalPages;
  const changes = useMemo(() => (history ? changesOf(history.entries, history.filter.kind !== "", hasOlder) : []), [history, hasOlder]);
  const undone = useMemo(() => {
    const known = history ? [...new Map([...history.latest, ...history.entries].map((entry) => [entry.id, entry])).values()] : [];
    const [latest, undos] = [latestOf(known), undosIn(known)];
    return new Map(changes.map((change) => [change[0].id, undoneSince(change, latest, undos)]));
  }, [history, changes]);
  const shown = matching(changes);
  const searchedUntil = hasOlder ? ` since ${dayOf(history.entries.at(-1)?.createdAt ?? new Date())}` : "";

  useEffect(() => {
    // Without an answer the filter just offers nobody to choose.
    callApi<string[]>("/api/audit-log/actors").then(
      (names) => setActors((known) => [...new Set([...names.filter((name) => name === viewer), ...names, ...known])]),
      () => undefined,
    );
  }, [viewer]);

  function choose(next: Filter) {
    setFilter(next);
    focusAfter(null);
    // Whoever looks at a page from here and comes back finds the same list.
    const query = new URLSearchParams({ ...(next.kind && { kind: next.kind }), ...(next.actor && { by: next.actor }) }).toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }

  function reload() {
    refresh();
    router.refresh();
  }

  async function undo(change: Change) {
    const [first] = change;
    const { question, changedSince } = undoWording(change);
    if (undoing || !(await confirm(question))) return;

    const send = (sure: boolean) =>
      change.length > 1
        ? callApi<{ notes: string[] }>("/api/audit-log/undo", { method: "POST", body: { changeId: first.changeId, confirm: sure } })
        : callApi<{ notes: string[] }>(`/api/audit-log/${first.id}/undo`, { method: "POST", body: { confirm: sure } });
    setUndoing(first.id);
    try {
      let answer;
      try {
        answer = await send(false);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "changed_since") throw error;
        if (!(await confirm(changedSince))) return;
        answer = await send(true);
      }
      showSuccess([undoneText(change), ...answer.notes].join(" "));
      // The button that was pressed is gone as soon as the list knows about it.
      focusAfter(detailsButtonId(change));
      reload();
    } catch (error) {
      showError(messageOf(error));
    } finally {
      setUndoing(null);
    }
  }

  function showOlder() {
    const known = new Set(shown.map(([first]) => first.id));
    void loadOlder((entries, isMore) => {
      const added = matching(changesOf(entries, filter.kind !== "", isMore)).find(([first]) => !known.has(first.id));
      const next = added ?? shown.at(-1);
      if (added || !isMore) focusAfter(next ? detailsButtonId(next) : FOUND_ID);
      return added !== undefined;
    });
  }

  function tryAgain() {
    if (problem?.during === "older") return showOlder();
    focusAfter(FOUND_ID);
    refresh();
  }

  return (
    <AdminPage
      title="Changes"
      intro="Everything that was added, changed or deleted on this site, newest first. Undo takes back that one change and nothing else."
      action={
        <Button disabled={!editingEnabled} onClick={() => setUndoingSeveral(true)}>
          Undo several at once…
        </Button>
      }
    >
      <LockedNotice />
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-x-(--col)">
          <SelectField label="Kind" value={filter.kind} onChange={(event) => choose({ ...filter, kind: event.target.value })}>
            <option value="">Everything</option>
            {kinds.map((type) => (
              <option key={type} value={type}>
                {capitalized(ENTITY_LABELS[type])}
              </option>
            ))}
          </SelectField>
          <SelectField label="By" value={filter.actor} onChange={(event) => choose({ ...filter, actor: event.target.value })}>
            <option value="">Anyone</option>
            {actors.map((actor) => (
              <option key={actor} value={actor}>
                {nameOf(actor)}
              </option>
            ))}
          </SelectField>
          <div className="max-sm:col-span-2">
            <TextField label="Search" type="search" placeholder="A name or a word" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
        </div>
        <p id={FOUND_ID} role="status" tabIndex={-1} className="text-sm text-muted">
          {words && history && `${shown.length === 0 ? "Nothing" : countOf(shown.length)} with “${search.trim()}”${searchedUntil}.`}
        </p>
      </div>

      {!history && !problem && <p className="text-muted">Loading…</p>}

      {history && (isCurrent || !problem) && (
        <div className={`flex flex-col gap-10 ${isCurrent ? "" : "opacity-60"}`} aria-busy={!isCurrent}>
          {byDay(shown).map(({ day, changes: ofDay }) => (
            <AdminSection key={day} title={day}>
              <ItemList label={`Changes, ${day}`} compact>
                {ofDay.map((change) => (
                  <ChangeItem
                    key={change[0].id}
                    change={change}
                    nameOf={nameOf}
                    undone={undone.get(change[0].id) ?? null}
                    undoing={undoing === change[0].id}
                    locked={!editingEnabled && !change.every(neverLocked)}
                    onUndo={undo}
                    onPreview={setPreview}
                  />
                ))}
              </ItemList>
            </AdminSection>
          ))}
          {changes.length === 0 && <EmptyNote>No changes here yet.</EmptyNote>}
        </div>
      )}

      {problem && (
        <Notice tone="danger">
          <p role="alert">{problem.text}</p>
          <Button size="sm" onClick={tryAgain}>
            {loading ? "Loading…" : "Try again"}
          </Button>
        </Notice>
      )}

      {hasOlder && isCurrent && !problem && (
        <Button className="self-center" onClick={showOlder}>
          {loading ? "Loading…" : words ? "Search older changes" : "Show older changes"}
        </Button>
      )}

      {undoingSeveral && <UndoSeveral actors={actors} initialActor={filter.actor} nameOf={nameOf} onDone={reload} onClose={() => setUndoingSeveral(false)} />}
      {preview && <AuditPreviewModal payload={preview} onClose={() => setPreview(null)} />}
    </AdminPage>
  );
}
