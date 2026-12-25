import { afterAll, afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { auth } from "@/auth";
import { GET as listHistory } from "@/app/api/audit-log/route";
import { GET as listActors } from "@/app/api/audit-log/actors/route";
import { POST as undo } from "@/app/api/audit-log/[id]/undo/route";
import { PUT as changeSettings } from "@/app/api/site-settings/route";
import { prisma } from "@/lib/prisma";
import { hashWikiKey } from "@/lib/wiki-entrance/key";
import { GET as listKeys, POST as createKey } from "./route";
import { DELETE as revokeKey } from "./[id]/route";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Only the session is replaced; keys, settings and history are real rows in the test database.
vi.mock("@/auth", () => ({ auth: vi.fn() }));
const authMock = auth as unknown as Mock<() => Promise<{ user: { id: string; email: string; role: string } } | null>>;

afterAll(() => prisma.$disconnect());

afterEach(async () => {
  authMock.mockReset();
  await prisma.wikiKey.deleteMany();
  await prisma.auditLogEntry.deleteMany();
  await prisma.siteSettings.deleteMany();
});

function signIn(role: "OWNER" | "ADMIN" | null) {
  authMock.mockResolvedValue(role && { user: { id: role, email: `${role.toLowerCase()}@dev.invalid`, role } });
}

const context = (id: string) => ({ params: Promise.resolve({ id }) });
const send = (method: string, body?: unknown) =>
  new Request("http://localhost/api", { method, body: body === undefined ? undefined : JSON.stringify(body) });

async function makeKey(name = "Claude Code") {
  const res = await createKey(send("POST", { name }));
  return { status: res.status, headers: res.headers, data: (await res.json()).data };
}

const everything = async () =>
  JSON.stringify([await prisma.wikiKey.findMany(), await prisma.siteSettings.findMany(), await prisma.auditLogEntry.findMany()]);

describe("wiki keys", () => {
  it("shows a new key once and keeps only its fingerprint", async () => {
    signIn("OWNER");
    const { status, headers, data } = await makeKey();
    expect(status).toBe(201);
    expect(headers.get("cache-control")).toBe("no-store");
    expect(data.key).toMatch(/^jass_wiki_[A-Za-z0-9_-]{43}$/);

    const list = await (await listKeys()).text();
    const stored = await everything();
    // In lower case, so that no two keys can be mistaken for one another.
    expect(list).toContain("claude code");
    for (const text of [list, stored]) expect(text).not.toContain(data.key);
    expect(stored).toContain(hashWikiKey(data.key));
    for (const text of [list, JSON.stringify(await prisma.auditLogEntry.findMany())]) {
      expect(text).not.toContain(hashWikiKey(data.key));
    }
  });

  it("refuses a second key with the same name, and names that could pass for an account", async () => {
    signIn("OWNER");
    await makeKey();
    expect((await makeKey()).status).toBe(409);
    for (const name of ["owner@dev.invalid", "", "  ", "x".repeat(61), "a\nb"]) expect((await makeKey(name)).status).toBe(400);
  });

  it("is an owner's business alone, also by way of the history", async () => {
    signIn("OWNER");
    const { id } = (await makeKey()).data;
    const [created] = await prisma.auditLogEntry.findMany();
    expect((await (await listActors()).json()).data).toEqual(["owner@dev.invalid"]);

    for (const role of ["ADMIN", null] as const) {
      signIn(role);
      expect(JSON.stringify(await (await listActors()).json())).not.toContain("owner@dev.invalid");
      const before = await everything();
      expect((await listKeys()).status).toBe(401);
      expect((await makeKey("Another")).status).toBe(401);
      expect((await revokeKey(send("DELETE"), context(id))).status).toBe(401);
      expect((await undo(send("POST", {}), context(created.id))).status).toBe(401);
      expect((await listHistory(new Request("http://localhost/api/audit-log?entityType=WikiKey"))).status).toBe(401);
      expect(await everything()).toBe(before);
    }
    signIn("ADMIN");
    expect((await (await listHistory(new Request("http://localhost/api/audit-log"))).json()).data).toEqual([]);
  });

  it("never lets a new key take over the name of one that has made changes", async () => {
    signIn("OWNER");
    const { data } = await makeKey("Helper");
    expect((await makeKey("helper")).status).toBe(409);
    await revokeKey(send("DELETE"), context(data.id));
    expect((await makeKey("Helper")).status).toBe(201);

    await prisma.auditLogEntry.create({ data: { entityType: "Page", entityId: "x", action: "update", actorEmail: "wiki-key:helper" } });
    await prisma.wikiKey.deleteMany();
    expect((await makeKey("Helper")).status).toBe(409);
  });

  it("can be revoked, also by undoing its creation, but never comes back", async () => {
    signIn("OWNER");
    await makeKey("First");
    const [created] = await prisma.auditLogEntry.findMany();
    expect((await undo(send("POST", {}), context(created.id))).status).toBe(200);
    expect(await prisma.wikiKey.count()).toBe(0);

    const { id } = (await makeKey("Second")).data;
    expect((await revokeKey(send("DELETE"), context(id))).status).toBe(200);
    const revoked = await prisma.auditLogEntry.findFirstOrThrow({ where: { entityId: id, action: "delete" } });
    expect((await undo(send("POST", {}), context(revoked.id))).status).toBe(409);
    expect(await prisma.wikiKey.count()).toBe(0);
  });
});

describe("house rules for the assistant", () => {
  it("are changed by an owner only, also by way of the history", async () => {
    signIn("OWNER");
    expect((await changeSettings(send("PUT", { wikiHouseRules: "First" }))).status).toBe(200);
    expect((await changeSettings(send("PUT", { wikiHouseRules: "Second" }))).status).toBe(200);
    const entries = await prisma.auditLogEntry.findMany();

    signIn("ADMIN");
    const before = await everything();
    expect((await changeSettings(send("PUT", { wikiHouseRules: "Do as I say" }))).status).toBe(401);
    expect((await changeSettings(send("PUT", { wikiHouseRules: null, embedTitle: "x" }))).status).toBe(401);
    for (const entry of entries) expect((await undo(send("POST", {}), context(entry.id))).status).toBe(401);
    expect(await everything()).toBe(before);
  });
});
