"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChangeDetails } from "@/components/admin/change-details";
import { timeOf, whyNotUndoable, type Change } from "@/components/admin/changes/history";
import { gistOf, mainOf, sentenceOf, titleOf, undoWording } from "@/components/admin/changes/wording";
import { Item, ITEM_LINK } from "@/components/admin/page-parts";
import { previewOf, type AuditPreviewPayload } from "@/components/admin/audit-preview-modal";
import { Button } from "@/components/ui/button";
import { pagePath } from "@/lib/routes";

export const detailsButtonId = (change: Change) => `details-${change[0].id}`;

type ChangeItemProps = {
  change: Change;
  /** What to call whoever has changed something. */
  nameOf: (actor: string | null) => string;
  /** What has become of it, such as "Undone since", or null if it still counts. */
  undone: string | null;
  undoing: boolean;
  locked: boolean;
  onUndo: (change: Change) => Promise<void>;
  onPreview: (payload: AuditPreviewPayload) => void;
};

/** One line of the history: what happened, by whom and when, what exactly, and the way back. */
export function ChangeItem({ change, nameOf, undone, undoing, locked, onUndo, onPreview }: ChangeItemProps) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [first] = change;
  const blocked = whyNotUndoable(change);
  const gist = gistOf(change);
  const { entityType, pageSlug, pageTitle } = mainOf(change);

  return (
    <Item
      title={
        // What no longer counts steps back.
        <span id={titleId} className={undone ? "font-normal" : undefined}>
          {titleOf(change)}
        </span>
      }
      details={
        <>
          {gist && <span className="text-foreground">{gist}</span>}
          <span>
            {timeOf(first.createdAt)}, {nameOf(first.actorEmail)}
          </span>
          {pageSlug !== null && (
            <span>
              {entityType === "Page" ? "Open " : "On "}
              <Link href={pagePath(pageSlug)} prefetch={false} className={ITEM_LINK}>
                {pageTitle}
              </Link>
            </span>
          )}
          <button type="button" id={detailsButtonId(change)} aria-expanded={open} aria-describedby={titleId} onClick={() => setOpen(!open)} className={`${ITEM_LINK} cursor-pointer`}>
            {open ? "Hide details" : "Details"}
          </button>
        </>
      }
      actions={
        undone || blocked ? (
          <span className="text-sm text-muted">{undone ?? "Can’t be undone"}</span>
        ) : (
          <Button size="sm" aria-describedby={titleId} disabled={locked} onClick={() => void onUndo(change)}>
            {undoing ? "Undoing…" : undoWording(change).button}
          </Button>
        )
      }
    >
      {open && (
        <div className="flex flex-col gap-6 border-l-4 border-joint py-1 pl-4">
          {blocked && <p className="text-sm text-muted">{blocked}</p>}
          {change.map((entry) => {
            const preview = previewOf(entry);
            return (
              <div key={entry.id} className="flex flex-col gap-3">
                {change.length > 1 && <h3 className="text-base">{sentenceOf(entry)}</h3>}
                <ChangeDetails entry={entry} />
                {preview && (
                  <Button size="sm" className="self-start" onClick={() => onPreview(preview)}>
                    Show as on the page
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Item>
  );
}
