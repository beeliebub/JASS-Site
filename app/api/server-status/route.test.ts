import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import type { ServerTarget } from "@/lib/validation/server-status";
import { clearDatabase } from "@/test/content";

const ping = vi.fn();
const resolve = vi.fn();
let isAdmin = false;
vi.mock("@/lib/minecraft-ping", () => ({ askForPlayers: ping }));
vi.mock("@/lib/server-status-target", () => ({ DEFAULT_PORT: 25565, resolveServer: resolve }));
vi.mock("@/lib/auth-guard", () => ({ requireAdmin: async () => isAdmin }));

const { POST } = await import("./route");
const { POST: test } = await import("./test/route");

const send = async (handler: typeof POST, body: unknown) => {
  const response = await handler(new Request("http://localhost/api/server-status", { method: "POST", body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
};

beforeEach(async () => {
  ping.mockReset().mockResolvedValue({ online: 3, max: 50 });
  // Stands for DNS: whatever starts with "internal" is not reachable from the internet.
  resolve.mockReset().mockImplementation(async ({ host, port }: ServerTarget, { publicOnly }: { publicOnly: boolean }) => (publicOnly && host.startsWith("internal") ? null : { name: host, port, addresses: [], certain: true }));
  const servers = ["listed.example", "internal.example", "busy.example"].map((host) => ({ label: host, protocol: "minecraft-java", host, port: 25565 }));
  await prisma.page.create({
    data: { slug: "status", title: "Status", published: true, blocks: { create: [
      { order: 0, type: "serverStatus", data: "{broken" },
      { order: 1, type: "serverStatus", data: JSON.stringify({ servers }) },
    ] } },
  });
});
afterEach(clearDatabase);
afterAll(() => prisma.$disconnect());

describe("the public server status", () => {
  const ask = (host: string) => ({ host, port: 25565 });

  it("contacts only servers that stand on a page, and answers for each on its own", async () => {
    const { status, body } = await send(POST, { servers: [ask("stranger.example"), ask("internal.example"), ask("Listed.example")] });
    expect(status).toBe(200);
    expect(body.data.map((entry: { state: string }) => entry.state)).toEqual(["unknown", "unknown", "online"]);
    expect(ping.mock.calls.map(([{ name }]) => name)).toEqual(["listed.example"]);
  });

  it("looks a server up once, however many ask for it", async () => {
    await Promise.all(["busy.example", "busy.example", "BUSY.example"].map((host) => send(POST, { servers: [ask(host)] })));
    expect(resolve).toHaveBeenCalledTimes(1);
  });
});

describe("trying out an address", () => {
  it("is for admins, and never reaches into the server's own network", async () => {
    expect((await send(test, { host: "listed.example", port: 25565 })).status).toBe(401);
    isAdmin = true;
    expect(await send(test, { host: "internal-db.example", port: 5432 })).toMatchObject({ body: { data: { classification: "unreachable" } } });
    expect(ping).not.toHaveBeenCalled();
    expect(await send(test, { host: "new.example", port: 25565 })).toMatchObject({ status: 200, body: { data: { classification: "online" } } });
  });

  it("reaches there only for the server that is named in the environment", async () => {
    vi.stubEnv("MC_SERVER_HOST", "internal-mc.example");
    const classified = async (port: number) => (await send(test, { host: "internal-mc.example", port })).body.data.classification;
    expect([await classified(25565), await classified(5432)]).toEqual(["online", "unreachable"]);
    vi.unstubAllEnvs();
  });
});
