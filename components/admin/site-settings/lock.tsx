"use client";

import { useEditMode } from "@/components/admin/edit-mode-context";
import { AdminSection } from "@/components/admin/page-parts";
import { useSetting } from "@/components/admin/site-settings/use-setting";
import { Button } from "@/components/ui/button";

/** The switch that stops everybody from changing the site (requireEditingEnabled in lib/auth-guard.ts). For owners and developers. */
export function Lock() {
  const { editingEnabled } = useEditMode();
  const { busy, problem, save } = useSetting({ editingEnabled });

  return (
    <AdminSection title="Lock all changes" text="For times when nothing may change, such as during an update or while you look into a problem. Only owners and developers see this part.">
      <div id="lock" className="flex flex-col items-start gap-5">
        <p className="status text-lg">
          <span aria-hidden className={editingEnabled ? "blaze blaze--online" : "blaze blaze--offline"} />
          <span>
            <strong>{editingEnabled ? "Not locked." : "Locked."}</strong> {editingEnabled ? "Everybody with an account can change the site." : "Nobody can change the site."}
          </span>
        </p>
        <Button
          variant={editingEnabled ? "secondary" : "primary"}
          disabled={busy}
          onClick={({ detail }) => {
            // The second click of a double click would take back what the first one did.
            if (detail < 2) void save({ editingEnabled: !editingEnabled }, editingEnabled ? "Locked. Nobody can change the site now." : "Unlocked. The site can be changed again.");
          }}
        >
          {busy ? "One moment…" : editingEnabled ? "Lock all changes" : "Unlock the site"}
        </Button>
        {problem && (
          <p role="alert" className="field__error">
            {problem}
          </p>
        )}
        <p className="max-w-xl text-muted">
          While it is locked, nobody can change or undo anything, owners and developers included, and wiki assistants can only read. Visitors notice nothing. Still open are signing in, passwords,
          accounts, and the keys and house rules for wiki assistants.
        </p>
      </div>
    </AdminSection>
  );
}
