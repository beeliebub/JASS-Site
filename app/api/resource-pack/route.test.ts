import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { crc32 } from "node:zlib";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { clearDatabase } from "@/test/content";
import { GET as download } from "./[id]/route";
import { POST } from "./route";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
let user: { id: string; email: string; role: string } | null;
vi.mock("@/auth", () => ({ auth: async () => (user ? { user } : null) }));

const uploads = fs.mkdtempSync(path.join(os.tmpdir(), "jass-packs-"));
process.env.UPLOADS_DIR = uploads;
const files = () => fs.readdirSync(path.join(uploads, "resource-packs"));

/** The simplest zip there is: nothing compressed. */
function zip(contents: Record<string, string>): Buffer {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(contents)) {
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt32LE(crc32(text), 14);
    local.writeUInt32LE(text.length, 18);
    local.writeUInt32LE(text.length, 22);
    local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    local.copy(entry, 16, 14, 28);
    entry.writeUInt32LE(at, 42);
    parts.push(local, Buffer.from(name + text));
    list.push(entry, Buffer.from(name));
    at += 30 + name.length + text.length;
  }
  const listBytes = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(listBytes.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, listBytes, end]);
}

const pack = (seed = "one") => zip({ "pack.mcmeta": `{"pack":{"description":"${seed}"}}`, "assets/minecraft/lang/en_us.json": "{}" });

async function send(file: Buffer, headers: Record<string, string> = {}) {
  const request = new Request("http://localhost/api/resource-pack", {
    method: "POST",
    body: new Uint8Array(file),
    headers: { "x-filename": "pack.zip", ...headers },
  });
  const response = await POST(request);
  const answer = (await response.json()) as { data?: { id: string; uuid: string; filename: string }; error?: { message: string } };
  return { status: response.status, ...answer };
}

beforeEach(async () => {
  user = { id: "admin", email: "admin@dev.invalid", role: "ADMIN" };
  await clearDatabase();
  await prisma.resourcePack.deleteMany();
  fs.rmSync(uploads, { recursive: true, force: true });
});
afterAll(async () => {
  fs.rmSync(uploads, { recursive: true, force: true });
  await prisma.$disconnect();
});

describe("uploading a resource pack", () => {
  it("stores it once, and refuses the same file a second time", async () => {
    const first = await send(pack());
    expect(first.status).toBe(201);
    const again = await send(pack(), { "x-filename": "other.zip" });
    expect(again.status).toBe(409);
    expect(again.error?.message).toContain("pack.zip");
    expect(files()).toHaveLength(1);
    expect(await prisma.resourcePack.count()).toBe(1);
  });

  it("puts a lost file back under the address that the Minecraft server knows", async () => {
    const { data: before } = await send(pack());
    fs.rmSync(path.join(uploads, "resource-packs", files()[0]));
    const { status, data } = await send(pack());
    expect(status).toBe(201);
    expect(data).toEqual(before);
    const response = await download(new Request("http://localhost"), { params: Promise.resolve({ id: data!.id }) });
    expect(Buffer.from(await response.arrayBuffer())).toEqual(pack());
  });

  it.each([
    ["text", Buffer.from("just some text, long enough"), "isn’t a zip file"],
    ["a damaged zip", pack().subarray(0, 120), "damaged"],
    ["a pack inside a folder", zip({ "My pack/pack.mcmeta": "{}", "My pack/assets/a.json": "{}" }), "“My pack”"],
    ["another zip", zip({ "holiday.txt": "sun and sand" }), "pack.mcmeta"],
    ["a data pack", zip({ "pack.mcmeta": "{}", "data/a/recipe/b.json": "{}" }), "data pack"],
  ])("refuses %s, and leaves nothing behind", async (_, file, reason) => {
    const { status, error } = await send(file);
    expect(status).toBe(400);
    expect(error?.message).toContain(reason);
    expect(files()).toEqual([]);
    expect(await prisma.resourcePack.count()).toBe(0);
  });

  it("gives a new version the id of the pack it replaces, if asked to", async () => {
    const { data: old } = await send(pack("one"));
    const { data: next } = await send(pack("two"), { "x-share-uuid-from": old!.id });
    const { data: other } = await send(pack("three"));
    expect(next!.uuid).toBe(old!.uuid);
    expect(other!.uuid).not.toBe(old!.uuid);
    expect((await send(pack("four"), { "x-share-uuid-from": "gone" })).status).toBe(409);
    expect(files()).toHaveLength(3);
  });

  it("takes names in any alphabet, which the download can still carry", async () => {
    const { data } = await send(pack(), { "x-filename": encodeURIComponent("Grüße/Zürich “neu” 包.zip") });
    expect(data!.filename).toBe("Zurich -neu- -.zip");
    const response = await download(new Request("http://localhost"), { params: Promise.resolve({ id: data!.id }) });
    expect(response.headers.get("content-disposition")).toContain(data!.filename);
  });

  it("is for admins, and not while the site is locked", async () => {
    await prisma.siteSettings.create({ data: { id: "singleton", editingEnabled: false } });
    expect((await send(pack())).status).toBe(403);
    user = null;
    expect((await send(pack())).status).toBe(401);
    expect(await prisma.resourcePack.count()).toBe(0);
  });
});
