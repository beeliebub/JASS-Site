import type { McStatus } from "@/lib/mc-status";

const WORDS: Record<McStatus["state"] | "checking", string> = {
  checking: "Checking…",
  online: "Online",
  offline: "Offline",
  unknown: "Can’t check right now",
};

type StatusProps = {
  /** `null` while the server is being asked. */
  status: McStatus | null;
};

/** The painted mark beside the words: full, empty, or half for "not known". It only repeats them. */
export function StatusMark({ status }: StatusProps) {
  const state = status?.state;
  return <span aria-hidden="true" className={`blaze blaze--${state === "online" || state === "offline" ? state : "unknown"}`} />;
}

export function StatusWords({ status }: StatusProps) {
  return (
    <>
      <strong>{WORDS[status?.state ?? "checking"]}</strong>
      {/* A server doesn't have to say how many play. */}
      {status?.state === "online" && status.maxPlayers > 0 && `, ${status.players} of ${status.maxPlayers} playing`}
    </>
  );
}

/** Whether a server is up, in one line. */
export function StatusBadge({ status, label }: StatusProps & { label?: string }) {
  return (
    <p className="status">
      <StatusMark status={status} />
      <span>
        {label && <strong>{label}: </strong>}
        <StatusWords status={status} />
      </span>
    </p>
  );
}
