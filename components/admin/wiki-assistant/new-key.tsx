"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { ConnectionNote, KEY_FILE, type Connection } from "@/components/admin/wiki-assistant/connection";
import { Button } from "@/components/ui/button";
import { useConfirm, type Question } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { ApiError, callApi, messageOf } from "@/lib/api-client";

export type WikiKeyInfo = { id: string; name: string; createdAt: string; createdBy: string | null; lastUsedAt: string | null };
export type NewKey = WikiKeyInfo & { key: string };

export function MakeKeyForm({ onMade }: { onMade: (made: NewKey) => void }) {
  const [making, setMaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function make(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (making) return;
    const form = event.currentTarget;
    setMaking(true);
    setProblem(null);
    try {
      const made = await callApi<NewKey>("/api/wiki-keys", { method: "POST", body: { name: new FormData(form).get("name") } });
      form.reset();
      onMade(made);
    } catch (error) {
      const hasOtherSigns = error instanceof ApiError && error.code === "validation_error";
      setProblem(hasOtherSigns ? "Use only letters from a to z, numbers, spaces, dots and dashes, and begin with a letter or number." : messageOf(error));
      form.querySelector("input")?.select();
    } finally {
      setMaking(false);
    }
  }

  return (
    <form onSubmit={make} className="flex max-w-xl flex-col items-start gap-4">
      <div className="w-full">
        <TextField
          label="Name of the new key"
          name="name"
          hint="The list of changes shows it beside everything the assistant does. One key for each assistant or computer."
          placeholder="claude code"
          required
          maxLength={60}
          autoComplete="off"
          error={problem}
        />
      </div>
      <Button id="make-key" type="submit" variant="primary">
        {making ? "Making the key…" : "Make a key"}
      </Button>
    </form>
  );
}

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col gap-8">{children}</ol>;
}

/** One thing to do. The number is only painted: the list counts by itself. */
export function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
      <span className="number mt-0.5" aria-hidden>
        {number}
      </span>
      <div className="flex flex-col items-start gap-3">
        <h3 className="text-lg">{title}</h3>
        {children}
      </div>
    </li>
  );
}

/** Saves the key as a file that curl can send without anyone having to look at it. */
function downloadKey(key: string) {
  const url = URL.createObjectURL(new Blob([`Authorization: Bearer ${key}\n`], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = KEY_FILE;
  link.click();
  URL.revokeObjectURL(url);
}

const WITHOUT_FILE: Question = {
  title: "Go on without the key file?",
  text: "You have not saved it, and the site can’t show this key again. You would have to remove it and make a new one.",
  action: "Go on without it",
  danger: true,
};

// What to do next stands at the heading, not at the button that was just pressed.
const takeFocus = (heading: HTMLElement | null) => heading?.focus();

/** The way from a key that was just made to an assistant that works. It is the only time the site knows the key. */
export function NewKeySteps({ created, connection, onDone }: { created: NewKey; connection: Connection; onDone: () => void }) {
  const confirm = useConfirm();
  const [saved, setSaved] = useState(false);
  useLeaveQuestion(!saved, WITHOUT_FILE);

  async function finish() {
    if (saved || (await confirm(WITHOUT_FILE))) onDone();
  }

  return (
    <section className="admin__section" aria-labelledby="new-key">
      <div className="admin__about">
        <h2 id="new-key" ref={takeFocus} tabIndex={-1}>
          Your new key “{created.name}”
        </h2>
        <p>Two more steps, and the assistant can begin.</p>
      </div>
      <div className="flex min-w-0 flex-col items-start gap-8">
        <Steps>
          <Step number={1} title="Make a key">
            <p className="text-muted">Done. It is called “{created.name}”.</p>
          </Step>
          <Step number={2} title="Save its file">
            <p>
              Put it on the computer the assistant runs on, outside of any project folder. <strong>Keep it to yourself:</strong> whoever has this file can change
              the wiki. The site shows a key only this once. If the file gets lost, remove the key and make a new one.
            </p>
            <Button
              variant={saved ? "secondary" : "primary"}
              onClick={() => {
                downloadKey(created.key);
                setSaved(true);
              }}
            >
              {saved ? "Save it again" : "Save key file"}
            </Button>
          </Step>
          <Step number={3} title="Give the assistant this note">
            <p>
              Paste it into the chat: there is nothing secret in it. If the assistant asks for the key file, tell it <strong>where the file is</strong>, not what
              is in it.
            </p>
            <ConnectionNote {...connection} />
          </Step>
          <Step number={4} title="Begin with something small">
            <p>
              For example: “Read the wiki and correct the spelling on one page.” What it did then stands under{" "}
              <Link href="/admin/audit-log" className="link">
                Changes
              </Link>
              , where you can undo it.
            </p>
          </Step>
        </Steps>
        <Button onClick={() => void finish()}>Done</Button>
      </div>
    </section>
  );
}
