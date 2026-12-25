"use client";

import { useState, type FormEvent } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { AdminSection } from "@/components/admin/page-parts";
import { useSend } from "@/components/admin/use-changes";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { messageOf, saveFields } from "@/lib/api-client";
import { CONTENT_KEYS, type SiteContent } from "@/lib/content-keys";

const FIELDS: { name: keyof SiteContent; label: string; hint: string }[] = [
  { name: "serverIp", label: "Server address", hint: "Players copy it on the front page and at the end of every page." },
  { name: "heroName", label: "Name", hint: "Stands in big letters on the front page." },
  { name: "heroTagline", label: "Tagline", hint: "The sentence below the name." },
];

/** The texts of the welcome area. They can be changed there as well, but whoever looks for the server address looks here first. */
export function Basics({ content }: { content: SiteContent }) {
  const { editingEnabled } = useEditMode();
  const send = useSend();
  const [typed, setTyped] = useState(content);
  // The page only learns of a change when it has been loaded again. Until then this knows that nothing is left to save.
  const [saved, setSaved] = useState(content);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ name: keyof SiteContent; text: string } | null>(null);
  const changed = FIELDS.filter(({ name }) => typed[name].trim() !== saved[name]);
  useLeaveQuestion(changed.length > 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    for (const { name, label } of changed) {
      const value = typed[name].trim();
      try {
        if (!value) throw new Error(`“${label}” can’t be empty.`);
        await send(saveFields(`/api/content/${encodeURIComponent(CONTENT_KEYS[name])}`, { value }, { value: saved[name] }), "Saved. Everybody can see it now.");
        setSaved((known) => ({ ...known, [name]: value }));
      } catch (error) {
        setProblem({ name, text: messageOf(error) });
        break;
      }
    }
    setBusy(false);
  }

  return (
    <AdminSection title="Address and name" text="What players need to join, and what greets them on the front page. You can also change it there, with “Edit” switched on.">
      <form onSubmit={(event) => void submit(event)} className="flex max-w-xl flex-col items-start gap-5">
        {FIELDS.map(({ name, label, hint }) => (
          <div key={name} className="w-full">
            <TextField
              label={label}
              value={typed[name]}
              onChange={(event) => setTyped((texts) => ({ ...texts, [name]: event.target.value }))}
              disabled={!editingEnabled}
              autoComplete="off"
              {...(name === "serverIp" && { autoCapitalize: "none", spellCheck: false })}
              error={problem?.name === name ? problem.text : null}
              hint={hint}
            />
          </div>
        ))}
        <Button type="submit" variant="primary" disabled={!editingEnabled} aria-disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </form>
    </AdminSection>
  );
}
