import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { postSnapshot } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { revisionOf } from "@/lib/revision";
import { CUSTOM_THEME_TOKEN_FIELDS } from "@/lib/themes";
import { clearDatabase } from "@/test/content";
import { PUT as saveBlock } from "./blocks/[id]/route";
import { POST as addBlock } from "./blocks/route";
import { PUT as saveNavItem } from "./nav-items/[id]/route";
import { PUT as savePage } from "./pages/[id]/route";
import { PUT as savePost } from "./posts/[id]/route";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "admin", email: "admin@dev.invalid", role: "ADMIN" } }) }));

type Handler = (req: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;

async function save(handler: Handler, id: string, body: unknown) {
  const response = await handler(new Request("http://localhost/api", { method: "PUT", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
  const answer = (await response.json()) as { data?: { revision: string }; error?: { code: string } };
  return { status: response.status, code: answer.error?.code, revision: answer.data?.revision };
}

const markdown = async () => JSON.parse((await prisma.block.findUniqueOrThrow({ where: { id: "text" } })).data).markdown as string;
const historyLength = () => prisma.auditLogEntry.count();

beforeEach(async () => {
  await clearDatabase();
  await prisma.page.create({
    data: {
      id: "about",
      slug: "about",
      title: "About",
      published: true,
      blocks: {
        create: [
          { id: "text", type: "richText", order: 0, data: JSON.stringify({ markdown: "First version." }) },
          { id: "news", type: "postList", order: 1, data: "{}" },
        ],
      },
    },
  });
  await prisma.post.create({ data: { id: "post", blockId: "news", slug: "post", title: "Post", excerpt: "Short.", body: "Long.", publishedAt: new Date() } });
});
afterAll(() => prisma.$disconnect());

describe("a block that two people edit", () => {
  it("keeps the first save and refuses the one built on the older version", async () => {
    const opened = revisionOf((await prisma.block.findUniqueOrThrow({ where: { id: "text" } })).data);
    const first = await save(saveBlock, "text", { data: { markdown: "Mine." }, basedOn: opened });
    expect(first.status).toBe(200);

    expect(await save(saveBlock, "text", { data: { markdown: "Theirs." }, basedOn: opened })).toMatchObject({ status: 409, code: "changed_since" });
    expect(await markdown()).toBe("Mine.");
    expect(await historyLength()).toBe(1);

    expect((await save(saveBlock, "text", { data: { markdown: "Theirs, after a look." }, basedOn: first.revision })).status).toBe(200);
    expect(await markdown()).toBe("Theirs, after a look.");
  });

  it("takes the same save once more, for an answer that got lost", async () => {
    const opened = revisionOf((await prisma.block.findUniqueOrThrow({ where: { id: "text" } })).data);
    const body = { data: { markdown: "Mine." }, basedOn: opened };
    const first = await save(saveBlock, "text", body);
    expect(await save(saveBlock, "text", body)).toMatchObject({ status: 200, revision: first.revision });
  });
});

describe("a post that two people edit", () => {
  it("refuses the save built on the older version and leaves the post alone", async () => {
    const opened = revisionOf(postSnapshot(await prisma.post.findUniqueOrThrow({ where: { id: "post" }, include: { tags: true } })));
    expect((await save(savePost, "post", { title: "Mine", basedOn: opened })).status).toBe(200);

    expect(await save(savePost, "post", { title: "Theirs", excerpt: "Other.", basedOn: opened })).toMatchObject({ status: 409, code: "changed_since" });
    expect(await prisma.post.findUniqueOrThrow({ where: { id: "post" } })).toMatchObject({ title: "Mine", excerpt: "Short." });
    expect(await historyLength()).toBe(1);
  });
});

describe("settings that two people change field by field", () => {
  it("refuses a field that somebody else has changed since, and lets the others through", async () => {
    expect((await save(savePage, "about", { title: "Mine", was: { title: "About" } })).status).toBe(200);
    expect(await save(savePage, "about", { title: "Theirs", was: { title: "About" } })).toMatchObject({ status: 409, code: "changed_since" });
    expect((await save(savePage, "about", { metaDescription: "Theirs.", was: { metaDescription: null } })).status).toBe(200);
    expect(await prisma.page.findUnique({ where: { id: "about" } })).toMatchObject({ title: "Mine", metaDescription: "Theirs." });
    expect(await historyLength()).toBe(2);
  });

  it("compares a header text by what it says", async () => {
    const [before, mine] = [{ kind: "text", text: "Hello" }, { kind: "text", text: "Mine" }];
    expect((await save(savePage, "about", { headerContent: before, was: { headerContent: null } })).status).toBe(200);
    expect((await save(savePage, "about", { headerContent: mine, was: { headerContent: before } })).status).toBe(200);
    expect(await save(savePage, "about", { headerContent: null, was: { headerContent: before } })).toMatchObject({ status: 409, code: "changed_since" });
  });

  it("takes the same change once more, for an answer that got lost", async () => {
    const body = { title: "Mine", was: { title: "About" } };
    expect((await save(savePage, "about", body)).status).toBe(200);
    expect((await save(savePage, "about", body)).status).toBe(200);
  });
});

/** What such a page sends is right for what it shows, but not for what is stored by now. */
describe("a page that has been open since before somebody else's change", () => {
  it("adds a block at the end if the one it was to follow is gone", async () => {
    await prisma.block.delete({ where: { id: "news" } });
    const body = { pageId: "about", type: "richText", data: { markdown: "New." }, behind: "news" };
    const response = await addBlock(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));
    expect(response.status).toBe(201);
    const blocks = await prisma.block.findMany({ orderBy: { order: "asc" } });
    expect(blocks.map(({ id, order }) => [id === "text", order])).toEqual([[true, 0], [false, 1]]);
  });

  it("can't give a menu entry two targets, or a page two themes", async () => {
    await prisma.navItem.create({ data: { id: "entry", label: "About", pageId: "about", order: 0 } });
    expect((await save(saveNavItem, "entry", { href: "/rules" })).status).toBe(200);
    expect(await prisma.navItem.findUnique({ where: { id: "entry" } })).toMatchObject({ href: "/rules", pageId: null });

    const colors = Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [field, "#123456"]));
    await prisma.customTheme.create({ data: { id: "moss", name: "Moss", ...colors } as never });
    await prisma.page.update({ where: { id: "about" }, data: { customThemeId: "moss" } });
    expect((await save(savePage, "about", { theme: "end" })).status).toBe(200);
    expect(await prisma.page.findUnique({ where: { id: "about" } })).toMatchObject({ theme: "end", customThemeId: null });
  });
});
