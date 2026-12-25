import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getSiteSettings } from "@/lib/site-settings";
import { prisma } from "@/lib/prisma";
import { getPictures } from "@/lib/uploads";
import { clearDatabase } from "@/test/content";
import { DELETE } from "./[filename]/route";
import { POST } from "./route";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "admin", email: "admin@dev.invalid", role: "ADMIN" } }) }));

const uploads = fs.mkdtempSync(path.join(os.tmpdir(), "jass-pictures-"));
process.env.UPLOADS_DIR = uploads;
const files = () => fs.readdirSync(path.join(uploads, "images"));

const upload = (seed: string) =>
  POST(new Request("http://localhost/api/uploads/images", { method: "POST", body: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from(seed.padEnd(12))]) }));

async function send(seed = "one") {
  const response = await upload(seed);
  expect(response.status).toBe(201);
  return ((await response.json()) as { data: { id: string; url: string } }).data;
}

const remove = async (id: string) => (await DELETE(new Request("http://localhost", { method: "DELETE" }), { params: Promise.resolve({ filename: id }) })).status;

beforeEach(async () => {
  await clearDatabase();
  fs.rmSync(uploads, { recursive: true, force: true });
});
afterAll(async () => {
  fs.rmSync(uploads, { recursive: true, force: true });
  await prisma.$disconnect();
});

describe("uploaded pictures", () => {
  const page = { slug: "castle", title: "The castle" };
  const uses: [string, (picture: { id: string; url: string }) => Promise<unknown>, string][] = [
    ["a block", ({ url }) => prisma.page.create({ data: { ...page, blocks: { create: { type: "image", order: 0, data: JSON.stringify({ url }) } } } }), "The castle"],
    ["the header of a page", ({ url }) => prisma.page.create({ data: { ...page, headerContent: JSON.stringify({ kind: "text", text: `![](${url})` }) } }), "The castle"],
    [
      "a news post",
      ({ url }) =>
        prisma.page.create({
          data: { ...page, blocks: { create: { type: "postList", order: 0, data: "{}", posts: { create: { slug: "opening", title: "Opening", excerpt: "", body: `![](${url})`, publishedAt: new Date() } } } } },
        }),
      "Opening",
    ],
    ["the design of an own block", ({ url }) => prisma.blockDefinition.create({ data: { key: "own", name: "Own", layout: "[]", htmlTemplate: `<img src="${url}">` } }), "Own block “Own”"],
    ["the tab icon", ({ id }) => prisma.siteSettings.create({ data: { id: "singleton", faviconImageId: id } }), "Tab icon"],
    ["link previews", ({ id }) => prisma.siteSettings.create({ data: { id: "singleton", embedImageId: id } }), "Link preview"],
  ];

  it.each(uses)("can't be deleted while %s shows them", async (_, use, label) => {
    const picture = await send();
    await use(picture);
    expect((await getPictures())[0].places.map((place) => place.label)).toEqual([label]);
    expect(await remove(picture.id)).toBe(409);
    expect(files()).toHaveLength(1);
  });

  it("are deleted with their file when nothing shows them", async () => {
    const [unused, other] = [await send("one"), await send("two")];
    expect(await remove(unused.id)).toBe(200);
    expect(files()).toHaveLength(1);
    expect((await getPictures()).map(({ id }) => id)).toEqual([other.id]);
  });

  it("are marked when their file is gone, and come back with the same upload", async () => {
    const picture = await send();
    await prisma.siteSettings.create({ data: { id: "singleton", faviconImageId: picture.id } });
    fs.rmSync(path.join(uploads, "images", files()[0]));
    expect((await getPictures())[0].missing).toBe(true);
    // The site then shows its own icon instead of a gap.
    expect((await getSiteSettings()).faviconUrl).toBeNull();

    expect(await send()).toEqual(picture);
    expect((await getPictures())[0].missing).toBe(false);
    expect((await getSiteSettings()).faviconUrl).toBe(picture.url);
  });

  it("can be deleted without their file, too", async () => {
    const picture = await send();
    fs.rmSync(path.join(uploads, "images", files()[0]));
    expect(await remove(picture.id)).toBe(200);
    expect(await getPictures()).toEqual([]);
  });
});

it("the site works without its folder for uploads, and an upload says that nothing was saved", async () => {
  const { id } = await send();
  await prisma.siteSettings.create({ data: { id: "singleton", faviconImageId: id } });
  // With a file in its place, nobody can make the folder.
  fs.rmSync(uploads, { recursive: true });
  fs.writeFileSync(uploads, "");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  expect(await getSiteSettings()).toMatchObject({ faviconImageId: id, faviconUrl: null });
  expect(await getPictures()).toMatchObject([{ id, missing: true }]);
  const response = await upload("two");
  expect([response.status, (await response.json()).error.code]).toEqual([500, "internal_error"]);
  expect(await prisma.uploadedImage.count()).toBe(1);
  log.mockRestore();
});
