"use client";

import { useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { messageOf, saveFields } from "@/lib/api-client";

const MAX_LENGTH = 4000;

/** What an owner wants the assistant to know. It stands in the guide that the assistant reads first. */
export function HouseRules({ initial }: { initial: string }) {
  const { showSuccess } = useToast();
  const [rules, setRules] = useState(initial);
  const [stored, setStored] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useLeaveQuestion(rules !== stored);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const tooMany = rules.trim().length - MAX_LENGTH;
    if (tooMany > 0) return setProblem(`This is ${tooMany} ${tooMany === 1 ? "character" : "characters"} too long.`);
    setSaving(true);
    setProblem(null);
    try {
      await saveFields("/api/site-settings", { wikiHouseRules: rules.trim() || null }, { wikiHouseRules: stored.trim() || null });
      setStored(rules);
      showSuccess("House rules saved.");
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="flex max-w-xl flex-col items-start gap-4">
      <div className="w-full">
        <TextAreaField
          label="How you want this wiki to be written"
          placeholder="Don’t mention events before they are announced."
          rows={6}
          value={rules}
          onChange={(event) => setRules(event.target.value)}
          error={problem}
          hint={`${rules.length.toLocaleString("en-US")} of ${MAX_LENGTH.toLocaleString("en-US")} characters.${rules === stored ? "" : " Not saved yet."}`}
        />
      </div>
      <Button type="submit" variant="primary">
        {saving ? "Saving…" : "Save house rules"}
      </Button>
    </form>
  );
}
