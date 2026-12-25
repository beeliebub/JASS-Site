"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { callApi, messageOf } from "@/lib/api-client";
import type { McStatus, PingFailureReason } from "@/lib/mc-status";

type Answer = { status: McStatus; classification: PingFailureReason | McStatus["state"]; error: string | null };

const REASONS: Partial<Record<Answer["classification"], string>> = {
  unreachable: "This address can’t be found, or it isn’t reachable from the internet.",
  "timed-out": "No answer within five seconds.",
  refused: "Nothing answers on this port. Is the server running?",
  "bad-protocol-response": "Something answers there, but it is not a Minecraft: Java Edition server.",
};

/** Tries an address out before it goes on a page. */
export function ServerStatusTest({ host, port }: { host: string | null | undefined; port: number | null | undefined }) {
  const [testing, setTesting] = useState(false);
  const address = `${host}:${port}`;
  /** Says nothing about an address that was typed since. */
  const [result, setResult] = useState({ address, text: "" });

  async function test() {
    if (testing) return;
    const show = (text: string) => setResult({ address, text });
    if (!host?.trim() || !port) return show("Enter an address and a port first.");
    setTesting(true);
    show("");
    try {
      const { status, classification, error } = await callApi<Answer>("/api/server-status/test", { method: "POST", body: { host: host.trim(), port } });
      const playing = status.maxPlayers > 0 ? `, ${status.players} of ${status.maxPlayers} playing` : "";
      show(status.state === "online" ? `Online${playing}.` : (REASONS[classification] ?? error ?? "The server did not answer."));
    } catch (error) {
      show(messageOf(error));
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={() => void test()} aria-disabled={testing}>
        {testing ? "Asking…" : "Test this address"}
      </Button>
      <span role="status" className="text-sm text-muted">
        {result.address === address && result.text}
      </span>
    </div>
  );
}
