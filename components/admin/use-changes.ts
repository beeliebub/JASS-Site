"use client";

import { startTransition, useCallback, useEffect, useOptimistic, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/admin/toast";
import { ApiError, messageOf } from "@/lib/api-client";

/** Refused because of who is asking, and not because of what the page shows. */
const NOT_ALLOWED = ["unauthorized", "site_editing_disabled"];

/**
 * Shows a change at once, sends it, and then reloads the page's data.
 *
 * The rows from the server stay the only lasting copy. A change is laid over them until its request has
 * ended; if the request fails, the overlay disappears by itself and the message is shown here, so callers need
 * neither a rollback nor a message of their own. Requests run one after another, in the order they were made.
 * `done` says what has happened, wherever "Saved" isn't the word for it.
 */
export function useChanges<State>(serverState: State) {
  const router = useRouter();
  const { showError, showSaving } = useToast();
  const [state, overlay] = useOptimistic(serverState, (current: State, change: (current: State) => State) => change(current));
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // Kept outside of rendering, so a change that arrives late (after an upload) builds on what is there by then.
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  const apply = useCallback(
    <T,>(change: (current: State) => State, request: (changed: State) => Promise<T>, done?: string): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const changed = change(latest.current);
        latest.current = changed;
        startTransition(async () => {
          overlay(change);
          const run = queue.current.then(() => request(changed));
          queue.current = run.catch(() => undefined);
          showSaving(run, done);
          try {
            const result = await run;
            startTransition(() => router.refresh());
            resolve(result);
          } catch (error) {
            showError(messageOf(error));
            // A refusal can mean that the page shows something that is no longer there. Without any answer
            // the data must stay as it is: reloading it now would end in the browser's error page. And whoever
            // may not change anything right now would lose edit mode with it, and every text typed but not saved.
            if (error instanceof ApiError && error.code && !NOT_ALLOWED.includes(error.code)) startTransition(() => router.refresh());
            reject(error);
          }
        });
      }),
    [overlay, router, showError, showSaving],
  );

  return [state, apply] as const;
}

/**
 * For windows and forms, which show their own errors: sends, and then reloads the page's data. It does so too when
 * somebody else was faster, so that a window that is opened again starts from their version.
 */
export function useSend() {
  const router = useRouter();
  const { showSaving } = useToast();
  return useCallback(
    async <T,>(request: Promise<T>, done?: string): Promise<T> => {
      showSaving(request, done);
      const reload = () => startTransition(() => router.refresh());
      try {
        const answer = await request;
        reload();
        return answer;
      } catch (error) {
        if (error instanceof ApiError && error.code === "changed_since") reload();
        throw error;
      }
    },
    [router, showSaving],
  );
}

/** For buttons and switches: nothing has to stay open after a failure, and its message is on screen already. */
export function ignoreFailure(change: Promise<unknown>) {
  void change.catch(() => undefined);
}
