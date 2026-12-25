"use client";

import { useEffect, useState } from "react";
import { callApi } from "@/lib/api-client";
import type { McStatus } from "@/lib/mc-status";

/** The server of this site itself, or one that is named on a page. */
export type StatusTarget = "own" | { host: string; port: number };

// The site keeps an answer for 30 seconds, so asking more often would bring nothing new.
const ASK_EVERY_MS = 45_000;

/**
 * What the servers last answered, asked again while the page is being looked at.
 * `null` stands for "not asked yet". When the site itself doesn't answer, the
 * last known state stays: a visitor on a bad connection must not read that a
 * running server is down.
 */
export function useServerStatus(targets: StatusTarget[], own: McStatus | null): (McStatus | null)[] {
  const key = JSON.stringify(targets);
  const [answers, setAnswers] = useState<Record<string, McStatus>>({});

  useEffect(() => {
    const asked = JSON.parse(key) as StatusTarget[];
    const named = asked.filter((target) => target !== "own");
    if (asked.length === 0) return;

    let current = true;
    const keep = (target: StatusTarget, answer: McStatus | undefined) => {
      const name = JSON.stringify(target);
      if (current) setAnswers((known) => ({ ...known, [name]: answer ?? known[name] ?? { state: "unknown", players: 0, maxPlayers: 0 } }));
    };
    const ask = () => {
      if (document.hidden) return;
      if (asked.includes("own")) callApi<McStatus>("/api/status").then((answer) => keep("own", answer), () => keep("own", undefined));
      if (named.length > 0) {
        callApi<McStatus[]>("/api/server-status", { method: "POST", body: { servers: named } }).then(
          (list) => named.forEach((target, index) => keep(target, list[index])),
          () => named.forEach((target) => keep(target, undefined)),
        );
      }
    };

    ask();
    const timer = setInterval(ask, ASK_EVERY_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [key]);

  return targets.map((target) => answers[JSON.stringify(target)] ?? (target === "own" ? own : null));
}
