import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { PrismaClient } from "@/app/generated/prisma/client";
import { removeWithHistory, storeChange } from "@/lib/audit-entities";
import { changeResponse } from "@/lib/change-response";
import { prisma } from "@/lib/prisma";
import { imagePath, packPath } from "@/lib/uploads";
import { clearDatabase } from "@/test/content";

vi.mock("@/auth", () => ({ auth: async () => null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

/** Another program that has the same file open, as the daily backup has. */
const reader = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL as string }) });

beforeAll(async () => {
  process.env.UPLOADS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "jass-uploads-"));
  await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 20");
});

afterAll(async () => {
  fs.rmSync(process.env.UPLOADS_DIR as string, { recursive: true });
  await clearDatabase();
  await reader.$disconnect();
  await prisma.$disconnect();
});

const rename = (name: string) => prisma.$transaction((tx) => tx.tag.update({ where: { id: "tag" }, data: { name } }));

it("a save that fails because the file is being read leaves nothing behind, and the next one is stored", async () => {
  await prisma.tag.create({ data: { id: "tag", name: "Before", color: "#aa0000" } });

  await reader.$transaction(async (tx) => {
    await tx.tag.findMany();
    await expect(rename("Never stored")).rejects.toThrow();
    expect(await prisma.tag.findMany()).toMatchObject([{ name: "Before" }]);
  });

  await rename("After");
  expect(await reader.tag.findMany()).toMatchObject([{ name: "After" }]);
});

it("says that nothing was saved, and why", async () => {
  const failing = (change: Parameters<typeof changeResponse>[1]) => changeResponse("Tag", change).then(async (answer) => [answer.status, (await answer.json()).error.code]);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  await reader.$transaction(async (tx) => {
    await tx.tag.findMany();
    expect(await failing((tx) => tx.tag.update({ where: { id: "tag" }, data: { name: "Locked" } }))).toEqual([503, "busy"]);
  });

  const [{ page_count: pages }] = await prisma.$queryRawUnsafe<{ page_count: bigint }[]>("PRAGMA page_count");
  await prisma.$queryRawUnsafe(`PRAGMA max_page_count = ${pages}`);
  expect(await failing((tx) => tx.contentBlock.create({ data: { key: "long", value: "x".repeat(1_000_000) } }))).toEqual([507, "no_space"]);
  await prisma.$queryRawUnsafe("PRAGMA max_page_count = 1073741823");
  expect(await failing(() => Promise.reject(new Error("ENOSPC: no space left on device, write")))).toEqual([507, "no_space"]);

  expect(await prisma.contentBlock.count()).toBe(0);
  expect(log).toHaveBeenCalledTimes(3);
  log.mockRestore();
});

it.each(["UploadedImage", "ResourcePack"] as const)("%s: the file stays until its deletion is stored, and if it has been uploaded again by then", async (type) => {
  const sha1 = "a".repeat(40);
  const file = type === "UploadedImage" ? imagePath(sha1, "png") : packPath(sha1);
  const add = () =>
    prisma.$transaction(async (tx) => {
      if (type === "UploadedImage") await tx.uploadedImage.create({ data: { id: "upload", sha1, ext: "png", mime: "image/png", size: 5 } });
      else await tx.resourcePack.create({ data: { id: "upload", sha1, uuid: "uuid", filename: "pack.zip", size: 5 } });
    });
  const remove = () => storeChange({ actorEmail: null }, (tx, ctx) => removeWithHistory(tx, type, "upload", ctx));
  await add();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "bytes");

  await reader.$transaction(async (tx) => {
    await tx.tag.findMany();
    await expect(remove()).rejects.toThrow();
  });
  expect(fs.existsSync(file)).toBe(true);

  await Promise.all([remove(), add()]);
  expect(fs.existsSync(file)).toBe(true);

  await remove();
  expect(fs.existsSync(file)).toBe(false);
});
