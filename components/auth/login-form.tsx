"use client";

import { useState, type FormEvent } from "react";
import { FormProblem } from "@/components/auth/form-problem";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { ApiError, messageOf } from "@/lib/api-client";
import { signInWithPassword } from "@/lib/sign-in";

/** `destination` is a path on this site that has been through safeNextPath(). */
export function LoginForm({ destination }: { destination: string }) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<{ text: string; atPassword: boolean } | null>(null);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setPending(true);
    setProblem(null);
    try {
      await signInWithPassword(String(fields.get("email")), String(fields.get("password")));
      // A full page load, because the server panel is a program of its own. It takes the place of
      // this page in the browser's history, so that Back doesn't lead to the form again.
      window.location.replace(destination);
    } catch (error) {
      const atPassword = error instanceof ApiError && error.code === "credentials";
      setProblem({ text: messageOf(error), atPassword });
      setPending(false);
      if (atPassword) form.querySelector<HTMLInputElement>("[name=password]")?.select();
    }
  }

  return (
    // `post`, because on a slow connection the form can be sent before its script is there. The browser then does it
    // by itself, and would otherwise put the password into the address.
    <form method="post" onSubmit={signIn} className="flex flex-col items-start gap-5">
      <div className="flex w-full flex-col gap-5">
        <TextField label="E-mail" name="email" type="email" autoComplete="username" required />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" required error={problem?.atPassword ? problem.text : null} />
      </div>
      {problem && !problem.atPassword && <FormProblem>{problem.text}</FormProblem>}
      <Button type="submit" variant="primary">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
