import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { POST as undo } from "@/app/api/audit-log/[id]/undo/route";
import { PUT as changeOwnBlock } from "@/app/api/block-definitions/[id]/route";
import { POST as addOwnBlock } from "@/app/api/block-definitions/route";
import { PUT as changeBlock } from "@/app/api/blocks/[id]/route";
import { POST as addBlock } from "@/app/api/blocks/route";
import { customBlockData } from "@/lib/block-data";
import { defaultDataForFields, rowFields } from "@/lib/block-field-defaults";
import { prisma } from "@/lib/prisma";
import { LINK_HINT } from "@/lib/validation/links";
import { clearDatabase } from "@/test/content";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "admin", email: "admin@dev.invalid", role: "ADMIN" } }) }));

type Field = { key: string; label: string; fieldType: string; order: number; required: boolean; config: Record<string, unknown> };
type Answer = { data: { id: string; revision?: string }; error?: { message: string } };

async function call(handler: unknown, body: unknown, id = "") {
  const request = new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
  const response = await (handler as (req: Request, context: unknown) => Promise<Response>)(request, { params: Promise.resolve({ id }) });
  return { status: response.status, ...((await response.json()) as Answer) };
}

const field = (fieldType: string, required: boolean, config: Record<string, unknown> = {}, key = fieldType.toLowerCase()): Field => ({ key, label: key, fieldType, order: 0, required, config });

/** One field of every kind that can stand in a row. */
const everyKind = (required: boolean) => [
  field("text", required),
  field("richText", required),
  field("number", required),
  field("number", required, { min: 5, max: 9 }, "at-least-five"),
  field("number", required, { max: -3 }, "below-zero"),
  field("boolean", required),
  field("color", required),
  field("image", required),
  field("link", required, { allowNewTab: false }),
  field("select", required, { options: [{ value: "small", label: "Small" }, { value: "large", label: "Large" }] }),
];
const ownBlock = (fields: Field[]) => ({ name: "Test", layout: "stacked", fields: fields.map((one, order) => ({ ...one, order })) });

/** What the database holds for a block, and what its page makes of it. */
async function shown(id: string) {
  const block = await prisma.block.findUniqueOrThrow({ where: { id }, include: { blockDefinition: { include: { fields: true } } } });
  return customBlockData(block.blockDefinition!.fields, block.data);
}

beforeEach(async () => {
  await clearDatabase();
  await prisma.page.create({ data: { id: "page", slug: "page", title: "Page", published: true } });
});

afterAll(() => prisma.$disconnect());

async function onPage(fields: Field[], data?: unknown) {
  const { data: made } = await call(addOwnBlock, ownBlock(fields));
  const stored = await prisma.blockFieldDefinition.findMany({ where: { blockDefinitionId: made.id }, orderBy: { order: "asc" } });
  const added = await call(addBlock, { pageId: "page", type: "custom", blockDefinitionId: made.id, data: data ?? defaultDataForFields(stored) });
  return { ownBlockId: made.id, stored, added };
}

it.each([true, false])("a block and its rows can be added with a field of every kind (required: %s)", async (required) => {
  const { stored, added } = await onPage([...everyKind(required), field("repeater", required, { fields: everyKind(required) })]);
  expect(added.error).toBeUndefined();
  expect(added.status).toBe(201);
  expect(await shown(added.data.id)).toMatchObject(required ? { number: 0, "at-least-five": 5, "below-zero": -3, select: "small" } : { number: null, "at-least-five": null });

  const row = defaultDataForFields(rowFields(stored.find(({ fieldType }) => fieldType === "repeater")!));
  const saved = await call(changeBlock, { data: { ...defaultDataForFields(stored), repeater: [row, row] } }, added.data.id);
  expect(saved.error).toBeUndefined();
  expect((await shown(added.data.id)).repeater).toEqual([row, row]);
});

it("an optional choice can be taken back, a required one can't", async () => {
  const [optional, required] = [false, true].map((need) => ({ ...everyKind(need).at(-1)!, key: need ? "needed" : "free" }));
  const { added } = await onPage([optional, required]);
  expect((await call(changeBlock, { data: { free: "", needed: "large" } }, added.data.id)).status).toBe(200);
  expect((await call(changeBlock, { data: { free: "", needed: "" } }, added.data.id)).status).toBe(400);
  expect((await call(changeBlock, { data: { free: "huge", needed: "large" } }, added.data.id)).status).toBe(400);
});

it("a link has to lead somewhere, but one that is stored already stays until it is changed", async () => {
  const link = field("link", false, { allowNewTab: false });
  const { added } = await onPage([field("text", false), link, field("repeater", false, { fields: [field("text", false), link] })]);
  const { id } = added.data;
  for (const href of ["", "/shop", "https://example.com/shop", "#prices", "mailto:shop@example.com"]) {
    expect((await call(changeBlock, { data: { link: href } }, id)).status, href).toBe(200);
  }
  for (const href of ["www.example.com", "javascript:alert(1)", "//example.com", "ftp://example.com"]) {
    expect(await call(changeBlock, { data: { link: href } }, id), href).toMatchObject({ status: 400, error: { message: LINK_HINT } });
    expect(await call(changeBlock, { data: { repeater: [{ link: href }] } }, id), href).toMatchObject({ status: 400 });
  }

  const old = { text: "Our shop", link: "www.example.com", repeater: [{ text: "One", link: "shop.html" }, { text: "Two", link: "/two" }] };
  await prisma.$transaction((tx) => tx.block.update({ where: { id }, data: { data: JSON.stringify(old) } }));
  expect(await shown(id)).toEqual(old);
  expect((await call(changeBlock, { data: { ...old, text: "The shop" } }, id)).status).toBe(200);
  expect((await call(changeBlock, { data: { ...old, link: "www.example.org" } }, id)).status).toBe(400);
  expect((await call(changeBlock, { data: { ...old, link: "/shop" } }, id)).status).toBe(200);

  const entry = await prisma.auditLogEntry.findFirstOrThrow({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  expect((await call(undo, {}, entry.id)).error).toBeUndefined();
  expect(await shown(id)).toMatchObject({ link: "www.example.com" });
});

it("a change of the own block costs its pages no rows and no other field", async () => {
  const rows = [{ text: "One" }, { text: "Two" }];
  const { ownBlockId, added } = await onPage([field("text", false), field("repeater", false, { fields: [field("text", false)] })], { text: "Prices", repeater: rows });
  const fields = [field("text", true), field("number", true), field("repeater", true, { fields: [field("text", true), field("number", true, { min: 1 }), field("richText", true)] })];
  expect((await call(changeOwnBlock, { fields: ownBlock(fields).fields }, ownBlockId)).status).toBe(200);
  expect(await shown(added.data.id)).toEqual({ text: "Prices", number: 0, repeater: rows.map((row) => ({ ...row, number: 1, richtext: "" })) });
});

it("two own blocks can't have the same name", async () => {
  expect((await call(addOwnBlock, ownBlock([]))).status).toBe(201);
  expect(await call(addOwnBlock, ownBlock([]))).toMatchObject({ status: 409, error: { message: "The name “Test” is already taken." } });
});
