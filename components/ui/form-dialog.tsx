"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Button } from "@/components/ui/button";
import { Dialog, useConfirm } from "@/components/ui/dialog";
import { messageOf } from "@/lib/api-client";

/**
 * A window with a form. It stays open, with everything that was typed, until
 * saving has worked, and shows its own errors: a message behind an open window
 * can't be reached. `onSave` gets the fields by their names.
 */
export function FormDialog({ title, action, onSave, onClose, children, wide }: { title: string; action: string; onSave: (fields: FormData) => Promise<unknown>; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const confirm = useConfirm();
  const [typed, setTyped] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useLeaveQuestion(typed);

  async function close() {
    if (saving) return;
    if (typed && !(await confirm({ title: "Discard what you typed?", action: "Discard", danger: true }))) return;
    onClose();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setProblem(null);
    try {
      await onSave(new FormData(event.currentTarget));
      onClose();
    } catch (error) {
      setProblem(messageOf(error));
      setSaving(false);
    }
  }

  return (
    <Dialog title={title} onClose={() => void close()} wide={wide}>
      <form onSubmit={save} onInput={() => setTyped(true)} className="flex flex-col gap-5">
        {children}
        <div className="dialog__actions">
          {problem && (
            <p role="alert" className="field__error">
              {problem}
            </p>
          )}
          {/* Not `disabled` while it is saving: that would take the focus away from them. */}
          <Button onClick={() => void close()} aria-disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" aria-disabled={saving}>
            {saving ? "Saving…" : action}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
