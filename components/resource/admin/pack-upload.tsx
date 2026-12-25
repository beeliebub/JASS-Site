"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import type { ManagedPack } from "@/components/resource/admin/managed-pack";
import { sendPack } from "@/components/resource/admin/send-pack";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Button } from "@/components/ui/button";
import type { Question } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { FileDrop } from "@/components/ui/file-button";
import { useLocalDay } from "@/components/ui/local-time";
import { ApiError, messageOf } from "@/lib/api-client";
import { formatBytes } from "@/lib/format";
import { findPackProblem, MAX_PACK_BYTES } from "@/lib/resource-pack-file";

const LEAVE: Question = { title: "Stop the upload?", text: "It only goes on as long as this page is open.", action: "Stop and leave", danger: true };
const NEW_ID = "";

/** What is wrong with a file, found out before any of it is sent. */
async function problemWith(file: File): Promise<string | null> {
  if (file.size > MAX_PACK_BYTES) return `“${file.name}” is ${formatBytes(file.size)}. A pack can have up to ${MAX_PACK_BYTES / 1024 / 1024} MB.`;
  try {
    return await findPackProblem(file.size, async (start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer()));
  } catch {
    return `“${file.name}” can’t be read. Is it still where it was?`;
  }
}

/** From choosing a file to having it on the server. */
export function PackUpload({ packs, locked, onUploaded }: { packs: ManagedPack[]; locked: boolean; onUploaded: () => void }) {
  const router = useRouter();
  const dayOf = useLocalDay();
  const area = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [keepIdOf, setKeepIdOf] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const upload = useRef<AbortController>(null);
  const sending = sent !== null;
  useLeaveQuestion(sending, LEAVE);
  useEffect(() => () => upload.current?.abort(), []);

  // One entry for each id that is in use, named after the newest pack that has it.
  const withOwnId = packs.filter(({ uuid }, index) => packs.findIndex((other) => other.uuid === uuid) === index);
  const idSource = keepIdOf ?? withOwnId[0]?.id ?? NEW_ID;

  async function choose([chosen]: File[]) {
    const found = await problemWith(chosen);
    setProblem(found);
    setFile(found ? null : chosen);
  }

  function chooseAnother() {
    flushSync(() => {
      setProblem(null);
      setFile(null);
    });
    area.current?.querySelector("button")?.focus();
  }

  async function send(pack: File) {
    if (upload.current) return;
    const controller = new AbortController();
    upload.current = controller;
    setProblem(null);
    setSent(0);
    try {
      await sendPack(pack, { keepIdOf: idSource || null, onSent: setSent, signal: controller.signal });
      setFile(null);
      setKeepIdOf(null);
      onUploaded();
    } catch (error) {
      if (!controller.signal.aborted) setProblem(messageOf(error));
      // A refusal can be about a pack that this page doesn't show yet.
      if (error instanceof ApiError && error.code) startTransition(() => router.refresh());
    } finally {
      upload.current = null;
      setSent(null);
    }
  }

  const error = problem && (
    <p role="alert" className="field__error text-base">
      {problem}
    </p>
  );

  return (
    <div ref={area}>
      {file ? (
        <div className="flex flex-col gap-5 border-2 border-line p-5">
          <p className="wrap-anywhere">
            <strong>{file.name}</strong>, {formatBytes(file.size)}
          </p>
          {withOwnId.length > 0 && (
            <details>
              <summary className="cursor-pointer py-2 font-semibold pointer-coarse:py-3">Advanced: the pack id</summary>
              <div className="mt-2">
                <SelectField
                  label="Pack id"
                  value={idSource}
                  disabled={sending}
                  onChange={(event) => setKeepIdOf(event.target.value)}
                  hint="Minecraft recognizes a pack by its id. With the same id, this is a new version of that pack: players get it in place of the old one the next time they join. A new id is only needed for a different pack."
                >
                  {withOwnId.map(({ id, filename, uploadedAt }) => (
                    <option key={id} value={id}>
                      Same as “{filename}”, {dayOf(uploadedAt)}
                    </option>
                  ))}
                  <option value={NEW_ID}>New pack id</option>
                </SelectField>
              </div>
            </details>
          )}
          {error}
          <div className="flex flex-wrap gap-3">
            {/* Stays in its place while it works, with the focus: a second click must not hit “Cancel”. */}
            <Button autoFocus variant="primary" disabled={locked} aria-disabled={sending} onClick={() => void send(file)}>
              {sending ? "Uploading…" : problem ? "Try again" : "Upload"}
            </Button>
            <Button variant="secondary" onClick={() => (sending ? upload.current?.abort() : chooseAnother())}>
              {sending ? "Cancel the upload" : "Another file"}
            </Button>
          </div>
          {sending && (
            <div className="flex flex-col gap-2">
              <progress
                value={Math.min(sent, file.size)}
                max={file.size}
                aria-label="Upload"
                className="h-4 w-full appearance-none border border-border-strong bg-surface [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-surface [&::-webkit-progress-value]:bg-primary"
              />
              <p>{sent < file.size ? `${formatBytes(sent)} of ${formatBytes(file.size)} sent (${Math.floor((sent / file.size) * 100)}%)` : "Everything is sent. The server is checking the pack…"}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <FileDrop accept=".zip,application/zip" disabled={locked} onFiles={(files) => void choose(files)} hint={`It has to be a .zip file of up to ${MAX_PACK_BYTES / 1024 / 1024} MB.`}>
            Choose a pack
          </FileDrop>
          {error}
        </div>
      )}
    </div>
  );
}
