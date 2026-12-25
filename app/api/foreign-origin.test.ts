import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { clearDatabase } from "@/test/content";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "owner", email: "owner@dev.invalid", role: "OWNER" } }) }));
let origin = "";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "site.example", origin }) }));

process.env.UPLOADS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "jass-foreign-"));
afterAll(async () => {
  fs.rmSync(process.env.UPLOADS_DIR as string, { recursive: true, force: true });
  await clearDatabase();
  await prisma.$disconnect();
});

type Handler = (req: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

/** These don't go by the session of a browser: Auth.js has a check of its own, others want a key or a direct connection, and anyone may ask for the state of a game server. */
const NOT_BY_SESSION = /^((auth|panel|wiki)[\\/]|server-status.route)/;
const routes = fs.readdirSync(import.meta.dirname, { recursive: true, encoding: "utf8" }).filter((file) => path.basename(file) === "route.ts" && !NOT_BY_SESSION.test(file));

async function statusOf(handler: Handler, method: string, from: string, body = "{}") {
  origin = from;
  const request = new Request("https://site.example/api", { method, body: method === "DELETE" ? undefined : body });
  return (await handler(request, { params: Promise.resolve({ id: "none", key: "none", filename: "none" }) })).status;
}

it.each(routes)("%s: a page of another site can't change anything with the session of whoever looks at it", async (file) => {
  const handlers = (await import(path.join(import.meta.dirname, file))) as Record<string, Handler | undefined>;
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const handler = handlers[method];
    if (!handler) continue;
    for (const foreign of ["https://map.site.example", "https://site.example:8443", "null"]) expect(await statusOf(handler, method, foreign), `${method} from ${foreign}`).toBe(401);
    expect(await statusOf(handler, method, "https://site.example"), `${method} from the site itself`).not.toBe(401);
  }
});

it("a live map on a subdomain can't make itself an owner", async () => {
  const { POST } = (await import("./users/route")) as { POST: Handler };
  const account = JSON.stringify({ email: "new@dev.invalid", password: "long-enough-1", role: "OWNER" });
  expect(await statusOf(POST, "POST", "https://map.site.example", account)).toBe(401);
  expect(await prisma.user.count()).toBe(0);
  expect(await statusOf(POST, "POST", "https://site.example", account)).toBe(201);
});
