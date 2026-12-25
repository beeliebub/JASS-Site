"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSend } from "@/components/admin/use-changes";
import { messageOf, saveFields } from "@/lib/api-client";
import type { SiteSettingsUpdateInput } from "@/lib/validation/site-settings";

type Change = SiteSettingsUpdateInput | (() => Promise<SiteSettingsUpdateInput>);

/**
 * Saves settings, of which the page shows the ones in `seen`: `busy` while it runs, and `problem` with the reason if it
 * fails. A second click in the meantime does nothing. `save` also takes a
 * function, for a change that needs an upload first, and resolves to whether
 * it worked. `done` says what has happened, where "Saved" is not enough.
 */
export function useSetting(seen: SiteSettingsUpdateInput) {
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const running = useRef(false);

  async function save(change: Change, done?: string): Promise<boolean> {
    if (running.current) return false;
    running.current = true;
    const pressed = document.activeElement;
    setBusy(true);
    setProblem(null);
    try {
      const body = typeof change === "function" ? await change() : change;
      await send(saveFields("/api/site-settings", body, seen), done);
      return true;
    } catch (error) {
      setProblem(messageOf(error));
      return false;
    } finally {
      running.current = false;
      flushSync(() => setBusy(false));
      // A button that was switched off while it worked has lost the keyboard's focus.
      if (document.activeElement === document.body && pressed instanceof HTMLElement) pressed.focus();
    }
  }

  return { busy, problem, save };
}

/** The field for a text that also has a standard, which stands for an empty field: `value` is null then. */
export function useSettingText(stored: string | null, max: number) {
  const [typed, setTyped] = useState(stored ?? "");
  // The page only learns of a change when it has been loaded again. Until then this knows that nothing is left to save.
  const [saved, setSaved] = useState(stored);
  const value = typed.trim() || null;
  return {
    typed,
    setTyped,
    value,
    saved,
    problem: value && value.length > max ? `That is ${value.length} characters long. Up to ${max} fit.` : null,
    unsaved: value !== saved,
    markSaved: () => setSaved(value),
  };
}
