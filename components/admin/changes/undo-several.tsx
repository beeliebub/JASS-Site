"use client";

import { useEffect, useState } from "react";
import { dayOf, timeOf } from "@/components/admin/changes/history";
import { fetchEntries } from "@/components/admin/changes/use-history";
import { countOf } from "@/components/admin/changes/wording";
import { FormProblem } from "@/components/auth/form-problem";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { ApiError, callApi, messageOf } from "@/lib/api-client";

const HOUR = 60 * 60 * 1000;
const PERIODS = [
  { label: "the last hour", length: HOUR },
  { label: "the last 24 hours", length: 24 * HOUR },
  { label: "the last 7 days", length: 7 * 24 * HOUR },
  { label: "the last 30 days", length: 30 * 24 * HOUR },
];

type Result = { undone: number; notes: string[]; left: { entryId: string; what: string; reason: string }[] };

/** What the button is going to undo, as far as the newest page of the history tells. */
function useExtent(actor: string, length: number): string | null {
  const [known, setKnown] = useState<{ actor: string; at: number; moments: string[]; isAll: boolean } | null>(null);

  useEffect(() => {
    if (!actor) return;
    const controller = new AbortController();
    fetchEntries({ kind: "", actor }, 1, controller.signal).then(
      ({ data, totalPages }) => controller.signal.aborted || setKnown({ actor, at: Date.now(), moments: data.map(({ createdAt }) => createdAt), isAll: totalPages === 1 }),
      // Without it the window only says less.
      () => undefined,
    );
    return () => controller.abort();
  }, [actor]);

  if (known?.actor !== actor) return null;
  const inTime = known.moments.filter((moment) => Date.parse(moment) >= known.at - length);
  const first = inTime.at(-1);
  if (!first) return "There are no changes in that time.";
  const isMore = !known.isAll && inTime.length === known.moments.length;
  return isMore ? `At least ${countOf(inTime.length)}.` : `${countOf(inTime.length)}, the first of them from ${dayOf(first)} at ${timeOf(first)}.`;
}

function explain(error: unknown): string {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === "not_found") return "There are no changes in that time.";
  if (code === "unauthorized") {
    return "Only an owner or developer can undo some of these changes, such as those to accounts. You can undo the others one by one in the list. If you are one, sign in again.";
  }
  // Without an answer the site may well be working on it, and an error can come after the first of them.
  if (code === null || code === "internal_error") return `${messageOf(error)} Some of it may be undone already. Trying again does no harm.`;
  return messageOf(error);
}

type UndoSeveralProps = { actors: string[]; initialActor: string; nameOf: (actor: string) => string; onDone: () => void; onClose: () => void };

/** Takes back everything one person or assistant has done lately. */
export function UndoSeveral({ actors, initialActor, nameOf, onDone, onClose }: UndoSeveralProps) {
  const [actor, setActor] = useState(initialActor);
  const [period, setPeriod] = useState(1);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const extent = useExtent(actor, PERIODS[period].length);

  /** What was said about the last choice doesn't have to be true for this one. */
  function choose(change: () => void) {
    setProblem(null);
    change();
  }

  async function undo() {
    if (working) return;
    setProblem(null);
    if (!actor) return setProblem("Choose whose changes to undo.");
    setWorking(true);
    try {
      const since = new Date(Date.now() - PERIODS[period].length).toISOString();
      setResult(await callApi("/api/audit-log/undo", { method: "POST", body: { actor, since } }));
      onDone();
    } catch (error) {
      setProblem(explain(error));
    } finally {
      setWorking(false);
    }
  }

  if (result) {
    const reasons = [...new Set(result.left.map(({ reason }) => reason))];
    // With a key it is a window of its own, which gets the focus. The button that had it is gone.
    return (
      <Dialog key="result" title={`${countOf(result.undone)} undone`} onClose={onClose}>
        {result.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        {result.left.length > 0 && (
          <>
            <p>These were left as they are. You can still undo them one by one in the list.</p>
            {/* Mostly all of them have the same reason, which is worth saying once. */}
            {reasons.map((reason) => (
              <div key={reason} className="border-t border-joint pt-3 text-sm">
                <p className="text-muted">{reason}</p>
                <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 font-semibold">
                  {result.left
                    .filter((entry) => entry.reason === reason)
                    .map(({ entryId, what }) => (
                      <li key={entryId}>{what}</li>
                    ))}
                </ul>
              </div>
            ))}
          </>
        )}
        <div className="dialog__actions">
          <Button onClick={onClose}>Close</Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="Undo several changes at once" onClose={() => working || onClose()}>
      <SelectField label="Made by" value={actor} onChange={(event) => choose(() => setActor(event.target.value))}>
        <option value="">Choose…</option>
        {actors.map((name) => (
          <option key={name} value={name}>
            {nameOf(name)}
          </option>
        ))}
      </SelectField>
      <SelectField label="In" value={period} onChange={(event) => choose(() => setPeriod(Number(event.target.value)))} hint={<span role="status">{extent}</span>}>
        {PERIODS.map(({ label }, index) => (
          <option key={label} value={index}>
            {label}
          </option>
        ))}
      </SelectField>
      <p>What somebody else has changed again since then is left alone, and you are told what it was. The undoing itself goes into the list too, so it can be undone.</p>
      <div className="dialog__actions">
        {problem && <FormProblem>{problem}</FormProblem>}
        <Button onClick={onClose} disabled={working}>
          Cancel
        </Button>
        <Button variant="primary" onClick={() => void undo()}>
          {working ? "Undoing…" : "Undo all of it"}
        </Button>
      </div>
    </Dialog>
  );
}
