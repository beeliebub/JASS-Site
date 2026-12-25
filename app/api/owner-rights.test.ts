import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { listPanelAccounts } from "@/lib/panel-accounts";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/roles";
import { clearDatabase } from "@/test/content";
import { GET as readHistory } from "./audit-log/route";
import { POST as askForPanel } from "./panel/identity/route";
import { PUT as changeSettings } from "./site-settings/route";
import { DELETE as deleteUser, PUT as changeUser } from "./users/[id]/route";
import { GET as listUsers, POST as addUser } from "./users/route";
import { GET as listKeys, POST as addKey } from "./wiki-keys/route";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
let user: { id: string; email: string; role: string } | null = null;
vi.mock("@/auth", () => ({ auth: async () => user && { user } }));

type Role = (typeof ROLES)[number];
type Handler = (req: Request, context: { params: Promise<never> }) => Promise<Response>;

async function call(handler: unknown, { id = "", body, query = "" }: { id?: string; body?: unknown; query?: string } = {}) {
  const request = new Request(`http://127.0.0.1:3000/api${query}`, { method: body ? "POST" : "GET", headers: { host: "127.0.0.1:3000" }, body: body ? JSON.stringify(body) : undefined });
  const answer = await (handler as Handler)(request, { params: Promise.resolve({ id }) as Promise<never> });
  return { status: answer.status, body: await answer.json() };
}

const account = (id: string, role: Role) => prisma.user.create({ data: { id, email: `${id}@dev.invalid`, passwordHash: "x", role } });
const signIn = (id: string, role: Role) => (user = { id, email: `${id}@dev.invalid`, role });
const roleOf = async (id: string) => (await prisma.user.findUnique({ where: { id } }))?.role;

async function clear() {
  user = null;
  await prisma.user.deleteMany();
  await prisma.wikiKey.deleteMany();
  await clearDatabase();
}
afterEach(clear);
afterAll(() => prisma.$disconnect());

describe("what only owners and developers may do", () => {
  it.each([
    ["OWNER", true],
    ["DEVELOPER", true],
    ["ADMIN", false],
  ] as const)("%s: %s", async (role, allowed) => {
    await account("target", "ADMIN");
    signIn("somebody", role);
    const statuses = [
      await call(listUsers),
      await call(addUser, { body: { email: "new@dev.invalid", password: "long-enough-1", role: "DEVELOPER" } }),
      await call(changeUser, { id: "target", body: { name: "Named" } }),
      await call(deleteUser, { id: "target" }),
      await call(listKeys),
      await call(addKey, { body: { name: "helper" } }),
      await call(readHistory, { query: "?entityType=User" }),
      await call(changeSettings, { body: { editingEnabled: false } }),
      await call(changeSettings, { body: { editingEnabled: true } }),
    ].map(({ status }) => status);
    expect(statuses).toEqual(allowed ? [200, 201, 200, 200, 200, 201, 200, 200, 200] : Array(9).fill(401));
  });

  it("always leaves an owner, whoever asks", async () => {
    await account("owner", "OWNER");
    await account("dev", "DEVELOPER");
    signIn("dev", "DEVELOPER");
    expect((await call(changeUser, { id: "owner", body: { role: "DEVELOPER" } })).status).toBe(409);
    expect((await call(deleteUser, { id: "owner" })).status).toBe(409);
    expect((await call(changeUser, { id: "dev", body: { role: "OWNER" } })).status).toBe(409);
    expect([await roleOf("owner"), await roleOf("dev")]).toEqual(["OWNER", "DEVELOPER"]);

    await account("second", "OWNER");
    expect((await call(changeUser, { id: "owner", body: { role: "ADMIN" } })).status).toBe(200);
    expect(await roleOf("owner")).toBe("ADMIN");
  });

  it("tells the panel that a developer is an owner, because it knows no other name for these rights", async () => {
    await account("dev", "DEVELOPER");
    expect((await call(askForPanel, { body: { userId: "dev" } })).body).toEqual({ data: { user: { id: "dev", role: "OWNER" } } });
    expect(await listPanelAccounts()).toMatchObject([{ id: "dev", role: "OWNER" }]);
  });
});
