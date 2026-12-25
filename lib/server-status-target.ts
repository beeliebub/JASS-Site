import type { LookupAddress } from "node:dns";
import { lookup, Resolver } from "node:dns/promises";
import { isIP } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import type { ServerTarget } from "@/lib/validation/server-status";

/** Goes with the addresses that were looked up for it, so that what has been checked is what gets contacted. */
export type ResolvedServer = {
  name: string;
  port: number;
  addresses: LookupAddress[];
  /** False if it could not be found out whether the name leads elsewhere. Then no answer from there doesn't mean that the server is down. */
  certain: boolean;
};

/** The port of an address that has none. */
export const DEFAULT_PORT = 25565;

/** The system can take half a minute to look a name up if a name server doesn't answer. */
const LOOKUP_TIMEOUT_MS = 5_000;

function isPrivateIpv4(address: string): boolean {
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return false;
  const [first, second, third] = octets;
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && ((second === 0 && (third === 0 || third === 2)) || second === 168)) ||
    (first === 198 && (second === 18 || second === 19 || (second === 51 && third === 100))) ||
    (first === 203 && second === 0 && third === 113) ||
    first >= 224
  );
}

/** The internet only gives out addresses that begin with 2 or 3. Of those, 2002: and 2001:0: stand for an IPv4 address, which can be any. */
function isPrivateIpv6(address: string): boolean {
  const [first, second] = address.split(":").map((part) => Number.parseInt(part || "0", 16));
  return !(first >= 0x2000 && first <= 0x3fff) || first === 0x2002 || (first === 0x2001 && second === 0);
}

function isInternalAddress(address: string): boolean {
  return isIP(address) === 4 ? isPrivateIpv4(address) : isPrivateIpv6(address);
}

/**
 * Where the game connects to for an address that a player enters. An SRV
 * record can name another place for it, but only for the usual port: whoever
 * enters another one means exactly that.
 */
async function followSrvRecord({ host, port }: ServerTarget): Promise<Omit<ResolvedServer, "addresses">> {
  const direct = { name: host, port, certain: true };
  if (port !== DEFAULT_PORT || isIP(host)) return direct;
  try {
    const [record] = await new Resolver({ timeout: 1_000, tries: 2 }).resolveSrv(`_minecraft._tcp.${host}`);
    return record ? { name: record.name, port: record.port, certain: true } : direct;
  } catch (error) {
    const { code } = error as { code?: unknown };
    return { ...direct, certain: code === "ENOTFOUND" || code === "ENODATA" };
  }
}

async function find(server: ServerTarget, publicOnly: boolean): Promise<ResolvedServer | null> {
  const target = await followSrvRecord(server);
  const addresses = await lookup(target.name, { all: true });
  if (addresses.length === 0 || (publicOnly && addresses.some(({ address }) => isInternalAddress(address)))) return null;
  return { ...target, addresses };
}

/**
 * Finds the server behind an address, or null if there is none. `publicOnly`
 * also refuses one inside the network that this site runs in: apart from the
 * owner of the machine, nobody may use the site to look around in there.
 */
export function resolveServer(server: ServerTarget, { publicOnly }: { publicOnly: boolean }): Promise<ResolvedServer | null> {
  return Promise.race([find(server, publicOnly).catch(() => null), wait(LOOKUP_TIMEOUT_MS, null, { ref: false })]);
}
