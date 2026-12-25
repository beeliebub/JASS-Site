"use client";

import { startTransition, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { editorLink } from "@/components/admin/editor-link";
import { useToast } from "@/components/admin/toast";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Button, buttonClass } from "@/components/ui/button";
import { messageOf } from "@/lib/api-client";

/**
 * For an editor with a page of its own. It holds everything in the browser
 * until saving has worked, and then the page at `list` comes back.
 */
export function useSaveEditor({ list, unsaved }: { list: string; unsaved: boolean }) {
  const router = useRouter();
  const { showSuccess } = useToast();
  const [state, setState] = useState<"open" | "saving" | "saved">("open");
  const [failure, setFailure] = useState<string | null>(null);
  useLeaveQuestion(unsaved && state !== "saved");

  async function save(name: string, send: () => Promise<{ id: string }>) {
    if (state !== "open") return;
    setState("saving");
    setFailure(null);
    try {
      const { id } = await send();
      setState("saved");
      showSuccess(`“${name}” is saved.`);
      startTransition(() => {
        router.push(`${list}#${editorLink({ id })}`);
        // Or the Back button would bring this editor back with what was stored before.
        router.refresh();
      });
    } catch (error) {
      setFailure(messageOf(error));
      setState("open");
    }
  }

  return { save, failure, saving: state !== "open" };
}

type SaveEditorProps = {
  list: string;
  /** What is being edited. Left out for something new. */
  entry?: { id: string };
  saving: boolean;
  failure: string | null;
  onSave: () => void;
  /** What has to be put right first, each with a way there. */
  problems: { text: string; goThere: () => void }[];
  /** What saving changes on the site. */
  children: ReactNode;
};

/** The end of such an editor: what saving will do, and the way out, which stays in sight all the time. It stands directly in the frame of the page. */
export function SaveEditor({ list, entry, saving, failure, onSave, problems, children }: SaveEditorProps) {
  const { editingEnabled } = useEditMode();

  return (
    <>
      <div className="border-t-2 border-line pt-5">
        <div className="max-w-3xl">{children}</div>
      </div>
      <div className="save-row -mt-8">
        {problems.length > 0 && (
          <div role="alert" className="max-h-[40dvh] basis-full overflow-auto">
            <p className="font-semibold">{problems.length === 1 ? "Before you can save, one thing is left to do:" : `Before you can save, ${problems.length} things are left to do:`}</p>
            <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
              {problems.map(({ text, goThere }) => (
                <li key={text}>
                  <button type="button" onClick={goThere} className="link cursor-pointer text-left wrap-anywhere pointer-coarse:min-h-11">
                    {text}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {failure && (
          <p role="alert" className="field__error basis-full">
            Not saved. {failure}
          </p>
        )}
        {/* Not `disabled` while it is saving: that would take the focus away from it. */}
        <Button variant="primary" aria-disabled={saving} disabled={!editingEnabled} onClick={onSave}>
          {saving ? "Saving…" : "Save"}
        </Button>
        <Link href={`${list}#${editorLink(entry)}`} className={buttonClass()}>
          Cancel
        </Link>
      </div>
    </>
  );
}
