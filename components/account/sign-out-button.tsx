"use client";

import { useState } from "react";
import { FormProblem } from "@/components/auth/form-problem";
import { Button } from "@/components/ui/button";
import { messageOf } from "@/lib/api-client";
import { signOut } from "@/lib/sign-in";

export function SignOutButton() {
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function leave() {
    if (leaving) return;
    setLeaving(true);
    setProblem(null);
    try {
      await signOut();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full page load keeps nothing of what was open in memory.
      window.location.assign("/login");
    } catch (error) {
      // Somebody at a shared computer must not walk away believing it had worked.
      setProblem(`You are still signed in. ${messageOf(error)}`);
      setLeaving(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {problem && <FormProblem>{problem}</FormProblem>}
      <Button onClick={() => void leave()}>{leaving ? "Signing out…" : "Sign out"}</Button>
    </div>
  );
}
