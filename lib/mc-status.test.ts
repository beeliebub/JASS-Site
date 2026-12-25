import { createServer, type AddressInfo, type Server, type Socket } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pingServer } from "@/lib/mc-status";
import { resolveServer } from "@/lib/server-status-target";

let addresses: Record<string, string[]>;
let srv: () => Promise<{ name: string; port: number }[]>;
vi.mock("node:dns/promises", () => ({
  lookup: async (name: string) => {
    if (!addresses[name]) throw Object.assign(new Error(), { code: "ENOTFOUND" });
    return addresses[name].map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));
  },
  Resolver: class {
    resolveSrv = () => srv();
  },
}));
const srvError = (code: string) => () => Promise.reject(Object.assign(new Error(), { code }));

let server: Server;
let connections: number;
let behave: (socket: Socket) => void;
beforeEach(async () => {
  addresses = { "mc.example": ["127.0.0.1"] };
  srv = srvError("ENOTFOUND");
  connections = 0;
  server = createServer((socket) => {
    connections++;
    socket.on("error", () => {});
    socket.once("data", () => behave(socket));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});
afterEach(() => server.close());

const portOf = () => (server.address() as AddressInfo).port;
const ping = async (host = "mc.example", port = portOf(), publicOnly = false) => {
  const { status, failure } = await pingServer({ host, port }, { publicOnly });
  return [status.state, status.players, status.maxPlayers, failure?.reason ?? null];
};

function varInt(value: number): number[] {
  return value < 0x80 ? [value] : [(value & 0x7f) | 0x80, ...varInt(value >>> 7)];
}
function answer(text: string): Buffer {
  const content = Buffer.concat([Buffer.from([0, ...varInt(Buffer.byteLength(text))]), Buffer.from(text)]);
  return Buffer.concat([Buffer.from(varInt(content.length)), content]);
}
const status = (players: unknown) => answer(JSON.stringify({ description: "Grüße", players }));

describe("asking a Minecraft server", () => {
  it("reads the answer, also if it arrives in pieces", async () => {
    behave = async (socket) => {
      for (const byte of status({ online: 3, max: 20 })) {
        socket.write(Buffer.from([byte]));
        await new Promise(setImmediate);
      }
    };
    expect(await ping()).toEqual(["online", 3, 20, null]);
  });

  it.each([undefined, null, "many", { online: "<b>7</b>", max: { a: 1 } }, { online: -5, max: 1e308 }])("is online without numbers if it sends %j", async (players) => {
    behave = (socket) => socket.write(status(players));
    expect(await ping()).toEqual(["online", 0, 0, null]);
  });

  it.each([
    ["a web server", "HTTP/1.1 400 Bad Request\r\n\r\n"],
    ["a server that never stops talking", Buffer.alloc(2_000_000, 0xff)],
    ["one that announces more than any status has", Buffer.from([...varInt(2 ** 30), 0, ...varInt(2 ** 30)])],
    ["one that sends no status", answer("null")],
    ["one that sends no JSON", answer("{")],
  ])("doesn't take %s for a Minecraft server that is down", async (_, bytes) => {
    behave = (socket) => socket.write(bytes);
    expect(await ping()).toEqual(["unknown", 0, 0, "bad-protocol-response"]);
  });

  it("says that it is down if nothing answers there", async () => {
    behave = (socket) => socket.destroy();
    expect(await ping()).toEqual(["offline", 0, 0, "refused"]);
    expect(await ping("mc.example", 1)).toEqual(["offline", 0, 0, "refused"]);
    expect(await ping("nowhere.example")).toEqual(["unknown", 0, 0, "unreachable"]);
  });

  it("follows an SRV record as the game does, and doesn't guess if there may be one", async () => {
    behave = (socket) => socket.write(status({ online: 1, max: 2 }));
    addresses["other.example"] = ["127.0.0.1"];
    srv = async () => [{ name: "other.example", port: portOf() }];
    expect(await ping("only-srv.example", 25565)).toEqual(["online", 1, 2, null]);
    expect(await ping("mc.example", 1)).toEqual(["offline", 0, 0, "refused"]);

    srv = srvError("ESERVFAIL");
    expect(await resolveServer({ host: "mc.example", port: 25565 }, { publicOnly: false })).toMatchObject({ name: "mc.example", port: 25565, certain: false });
  });
});

describe("a server that somebody has put on a page", () => {
  it.each([["127.0.0.1"], ["10.0.0.1"], ["172.17.0.1"], ["192.168.1.1"], ["169.254.169.254"], ["100.64.0.1"], ["::1"], ["::ffff:127.0.0.1"], ["::ffff:7f00:1"], ["fd00::1"], ["fe80::1"], ["64:ff9b::7f00:1"], ["2002:7f00:1::"], ["2001:0:7f00:1::"], ["93.184.215.14", "127.0.0.1"]])(
    "is not contacted at %s, inside the site's own network",
    async (...found) => {
      addresses = { "mc.example": found };
      expect(await ping("mc.example", portOf(), true)).toEqual(["unknown", 0, 0, "unreachable"]);
      srv = async () => [{ name: "mc.example", port: portOf() }];
      expect(await ping("srv.example", 25565, true)).toEqual(["unknown", 0, 0, "unreachable"]);
      expect(connections).toBe(0);
    },
  );

  it("is looked up on the internet, whichever kind of address it has", async () => {
    addresses = { "mc.example": ["93.184.215.14", "2606:2800:21f::1"], "2606:2800:21f::1": ["2606:2800:21f::1"] };
    for (const host of Object.keys(addresses)) expect(await resolveServer({ host, port: 25565 }, { publicOnly: true })).toMatchObject({ name: host, certain: true });
  });
});
