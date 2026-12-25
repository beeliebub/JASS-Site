import { askForPlayers } from "@/lib/minecraft-ping";
import { DEFAULT_PORT, resolveServer } from "@/lib/server-status-target";
import type { ServerTarget } from "@/lib/validation/server-status";

/**
 * Live status of Minecraft servers, for the visitors of the site.
 *
 * "unknown" is a state of its own: a site that can't check must never tell
 * players that a running server is down.
 */
export type McStatus = { state: "online" | "offline" | "unknown"; players: number; maxPlayers: number };

export type PingFailureReason = "unreachable" | "timed-out" | "refused" | "bad-protocol-response" | "unknown";
export type ServerStatusDiagnostic = { status: McStatus; failure: { reason: PingFailureReason; message: string } | null };

export const UNKNOWN_STATUS: McStatus = { state: "unknown", players: 0, maxPlayers: 0 };

const CACHE_TTL_MS = 30_000;
const PING_TIMEOUT_MS = 5_000;

/** The configured server of this site (`MC_SERVER_HOST`, `MC_SERVER_PORT`), or null. */
export function configuredServer(): ServerTarget | null {
  const host = process.env.MC_SERVER_HOST;
  return host ? { host, port: Number(process.env.MC_SERVER_PORT) || DEFAULT_PORT } : null;
}

/**
 * What a failed ping says about a server. It is down if its machine refuses or
 * doesn't react. A missing network on this side, or another program behind that
 * port, says nothing about it.
 */
const FAILURES: { codes: unknown[]; reason: PingFailureReason; state: McStatus["state"] }[] = [
  { codes: ["ECONNREFUSED", "ECONNRESET", "EPIPE"], reason: "refused", state: "offline" },
  { codes: ["ETIMEDOUT"], reason: "timed-out", state: "offline" },
  { codes: ["EHOSTUNREACH"], reason: "unreachable", state: "offline" },
  { codes: ["ENETUNREACH"], reason: "unreachable", state: "unknown" },
  { codes: ["EBADMSG"], reason: "bad-protocol-response", state: "unknown" },
];

function failureOf(error: unknown) {
  // One error for each address of the server. The first line above that fits any of them counts.
  const errors: { code?: unknown; message?: unknown }[] = error instanceof AggregateError ? error.errors : [error];
  const { reason, state } = FAILURES.find(({ codes }) => errors.some(({ code }) => codes.includes(code))) ?? { reason: "unknown" as const, state: "unknown" as const };
  return { reason, state, message: errors.map(({ message }) => message).join("; ").slice(0, 500) };
}

/** Asks a server directly. Never throws. About `publicOnly`, see lib/server-status-target.ts. */
export async function pingServer(target: ServerTarget, options: { publicOnly: boolean }): Promise<ServerStatusDiagnostic> {
  const server = await resolveServer(target, options);
  if (!server) return { status: UNKNOWN_STATUS, failure: { reason: "unreachable", message: "This address can't be found, or it isn't reachable from the internet." } };
  try {
    const { online, max } = await askForPlayers(server, AbortSignal.timeout(PING_TIMEOUT_MS));
    return { status: { state: "online", players: online, maxPlayers: max }, failure: null };
  } catch (error) {
    const { reason, state, message } = failureOf(error);
    return { status: { ...UNKNOWN_STATUS, state: server.certain ? state : "unknown" }, failure: { reason, message } };
  }
}

// One process serves the whole site, so its memory is enough to keep every
// visitor's request from becoming a ping of its own. Requests that arrive
// while a ping is under way wait for the same answer.
const cache = new Map<string, { answer: Promise<McStatus>; expiresAt: number }>();

/** What this site's own server answered last, for the first look at a page. */
let lastOwnAnswer: { status: McStatus; at: number } | null = null;
const LAST_ANSWER_COUNTS_MS = 5 * 60_000;

/** Never waits: a page must not take five seconds because a server doesn't answer. */
export function lastKnownStatus(): McStatus | null {
  return lastOwnAnswer && Date.now() - lastOwnAnswer.at < LAST_ANSWER_COUNTS_MS ? lastOwnAnswer.status : null;
}

/** The state of the server this site belongs to. */
export async function getOwnServerStatus(): Promise<McStatus> {
  const server = configuredServer();
  if (!server) return UNKNOWN_STATUS;
  const status = await getServerStatus(server, { publicOnly: false });
  lastOwnAnswer = { status, at: Date.now() };
  return status;
}

export function getServerStatus(target: ServerTarget, options: { publicOnly: boolean }): Promise<McStatus> {
  const now = Date.now();
  const key = JSON.stringify([target.host, target.port, options.publicOnly]);
  const known = cache.get(key);
  if (known && known.expiresAt > now) return known.answer;

  for (const [oldKey, { expiresAt }] of cache) if (expiresAt <= now) cache.delete(oldKey);
  const answer = pingServer(target, options).then(({ status, failure }) => {
    if (failure) console.warn(`The Minecraft server at ${target.host}:${target.port} is shown as ${status.state}: ${failure.message}`);
    return status;
  });
  cache.set(key, { answer, expiresAt: now + CACHE_TTL_MS });
  return answer;
}
