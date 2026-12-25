"use client";

import type { ReactNode } from "react";
import { StatusBadge, StatusMark, StatusWords } from "@/components/status/status-badge";
import { useServerStatus, type StatusTarget } from "@/components/status/use-server-status";
import type { McStatus } from "@/lib/mc-status";

type StatusEntry = {
  label?: string;
  protocol?: "minecraft-java" | "manual";
  host?: string | null;
  port?: number | null;
  /** Set for a header that shows this site's own server. */
  useGlobalStatus?: boolean;
  manualOnline?: boolean;
  manualPlayers?: number;
  manualMaxPlayers?: number;
};

type ServerListProps = {
  servers: StatusEntry[];
  /** What this site's own server last answered, to show until a new answer is there. */
  own: McStatus | null;
};

/** The port that a player doesn't have to type. */
const USUAL_PORT = 25565;

/** Where to ask, or null for a server whose state an admin sets by hand. An entry without an address is this site's own server. */
function targetOf({ protocol, host, port, useGlobalStatus }: StatusEntry): StatusTarget | null {
  if (protocol === "manual") return null;
  return host && port && !useGlobalStatus ? { host, port } : "own";
}

/** Every server with its live state. */
function useStates({ servers, own }: ServerListProps): { server: StatusEntry; status: McStatus | null; isOwn: boolean }[] {
  const targets = servers.map(targetOf);
  const answers = useServerStatus(
    targets.filter((target) => target !== null),
    own,
  );
  let next = 0;
  return servers.map((server, index) => ({
    server,
    isOwn: targets[index] === "own",
    status: targets[index] ? answers[next++] : { state: server.manualOnline ? "online" : "offline", players: server.manualPlayers ?? 0, maxPlayers: server.manualMaxPlayers ?? 0 },
  }));
}

/** The state of one or more servers in running text, such as in the header. */
export function ServerStatusList(props: ServerListProps) {
  return useStates(props).map(({ server, status }, index) => <StatusBadge key={index} status={status} label={server.label} />);
}

type ServerRowsProps = ServerListProps & {
  /** Where players reach this site's own server. */
  ownAddress?: string;
  /** The editor's fields, in place of what they change, and its controls below. */
  fields?: (index: number) => { key: number; label: ReactNode; address: ReactNode; controls: ReactNode };
};

/** One row per server, with its address. */
export function ServerRows({ ownAddress, fields, ...props }: ServerRowsProps) {
  return (
    <ul className="servers">
      {useStates(props).map(({ server: { label, host, port }, status, isOwn }, index) => {
        const field = fields?.(index);
        return (
          <li key={field?.key ?? index}>
            <StatusMark status={status} />
            <span className="servers__name">
              <strong>{field?.label ?? label}</strong>
              <span className="servers__address">{field?.address ?? (isOwn ? ownAddress : host && port && port !== USUAL_PORT ? `${host}:${port}` : host)}</span>
            </span>
            <span className="servers__state">
              <StatusWords status={status} />
            </span>
            {field?.controls}
          </li>
        );
      })}
    </ul>
  );
}
