"use client";

import { useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Notice } from "@/components/admin/page-parts";
import { FormProblem } from "@/components/auth/form-problem";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { ApiError, callApi, messageOf } from "@/lib/api-client";
import { PASSWORD_LENGTH } from "@/lib/passwords";
import { signInWithPassword } from "@/lib/sign-in";

type Problem = { text: string; field?: "current" | "repeat" };

function lengthHint(length: number): string {
  const missing = PASSWORD_LENGTH.min - length;
  if (length === 0) return `At least ${PASSWORD_LENGTH.min} characters. A few random words are hard to guess and easy to remember.`;
  return missing > 0 ? `${missing} more ${missing === 1 ? "character" : "characters"}.` : "Long enough.";
}

export function ChangePasswordForm({ email }: { email: string }) {
  const { showSuccess } = useToast();
  const [length, setLength] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  /** Set once this browser is no longer signed in, with what to do about it. */
  const [signedOut, setSignedOut] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const [currentPassword, newPassword, repeated] = ["current", "new", "repeat"].map((name) => String(fields.get(name)));

    const refuse = (next: Problem) => {
      setProblem(next);
      if (next.field) form.querySelector<HTMLInputElement>(`[name=${next.field}]`)?.select();
    };
    if (newPassword !== repeated) return refuse({ text: "The two new passwords are not the same.", field: "repeat" });

    setSaving(true);
    setProblem(null);
    try {
      await callApi("/api/account/password", { method: "PUT", body: { currentPassword, newPassword } });
      try {
        // The change has ended every session of this account, this one included.
        await signInWithPassword(email, newPassword);
        form.reset();
        setLength(0);
        showSuccess("Password changed. Other devices have been signed out.");
      } catch {
        setSignedOut("Your password is changed. Please sign in with the new one.");
      }
    } catch (error) {
      const code = error instanceof ApiError ? error.code : null;
      // The answer to an earlier try can get lost on the way although the password was changed.
      if (code === "unauthorized") setSignedOut("You are no longer signed in. If you have just tried to change your password, the new one is probably valid already.");
      else refuse({ text: messageOf(error), field: code === "bad_request" ? "current" : undefined });
    } finally {
      setSaving(false);
    }
  }

  if (signedOut) {
    return (
      <Notice tone="warning">
        <FormProblem>{signedOut}</FormProblem>
        <p>
          {/* A full page load: everything in memory belongs to the session that has ended. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/login" className="link">
            Sign in
          </a>
        </p>
      </Notice>
    );
  }

  return (
    // `post` for the same reason as in the form to sign in: without it, the passwords could end up in the address.
    <form method="post" onSubmit={save} className="flex max-w-md flex-col items-start gap-5">
      {/* Tells password managers which account this is about. */}
      <input type="email" name="email" value={email} readOnly hidden autoComplete="username" />
      <div className="flex w-full flex-col gap-5">
        <TextField label="Current password" name="current" type="password" autoComplete="current-password" required error={problem?.field === "current" ? problem.text : null} />
        <TextField
          label="New password"
          name="new"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_LENGTH.min}
          maxLength={PASSWORD_LENGTH.max}
          required
          hint={lengthHint(length)}
          onChange={(event) => setLength(event.target.value.length)}
        />
        <TextField label="New password again" name="repeat" type="password" autoComplete="new-password" required error={problem?.field === "repeat" ? problem.text : null} />
      </div>
      {problem && !problem.field && <FormProblem>{problem.text}</FormProblem>}
      <Button type="submit" variant="primary">
        {saving ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
