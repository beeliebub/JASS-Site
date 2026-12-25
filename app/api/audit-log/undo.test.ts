import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { blockSnapshot, featureSnapshot, navItemSnapshot } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { CUSTOM_THEME_TOKEN_FIELDS } from "@/lib/themes";
import { clearDatabase, dumpContent } from "@/test/content";
import * as block from "../blocks/[id]/route";
import * as blocks from "../blocks/route";
import * as blockType from "../block-definitions/[id]/route";
import * as blockTypes from "../block-definitions/route";
import * as text from "../content/[key]/route";
import * as theme from "../custom-themes/[id]/route";
import * as themes from "../custom-themes/route";
import * as card from "../features/[id]/route";
import * as cards from "../features/route";
import * as navItem from "../nav-items/[id]/route";
import * as navItems from "../nav-items/route";
import * as page from "../pages/[id]/route";
import * as pages from "../pages/route";
import * as post from "../posts/[id]/route";
import * as posts from "../posts/route";
import * as rule from "../rules/[id]/route";
import * as rules from "../rules/route";
import * as section from "../rule-sections/[id]/route";
import * as sections from "../rule-sections/route";
import * as settings from "../site-settings/route";
import * as tag from "../tags/[id]/route";
import * as tags from "../tags/route";
import { POST as undoEntry } from "./[id]/undo/route";
import { POST as undoSeveral } from "./undo/route";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const OWNER = { id: "owner", email: "owner@dev.invalid", role: "OWNER" };
const ADMIN = { id: "admin", email: "admin@dev.invalid", role: "ADMIN" };
let user = OWNER;
vi.mock("@/auth", () => ({ auth: async () => ({ user }) }));

type Handler = (req: Request, context: { params: Promise<never> }) => Promise<Response>;

/** Calls a route the way a browser would, and gives back what it answers. */
async function call(handler: unknown, body?: unknown, params: Record<string, string> = {}) {
  const request = new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body ?? {}) });
  const response = await (handler as Handler)(request, { params: Promise.resolve(params) as Promise<never> });
  const answer = (await response.json()) as { data?: Record<string, unknown>; error?: { code: string; message: string } };
  return { status: response.status, ...answer };
}

async function ok(handler: unknown, body?: unknown, params?: Record<string, string>): Promise<Record<string, unknown> & { id: string }> {
  const { status, data, error } = await call(handler, body, params);
  expect(error, JSON.stringify(error)).toBeUndefined();
  expect(status).toBeLessThan(300);
  return data as Record<string, unknown> & { id: string };
}

const entriesNewestFirst = () => prisma.auditLogEntry.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
const undo = (id: string, body?: unknown) => call(undoEntry, body, { id });

async function latestEntry() {
  return (await prisma.auditLogEntry.findFirstOrThrow({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] })).id;
}

const colors = Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [field, "#123456"]));
const data = (value: unknown) => JSON.stringify(value);

/** A small site with at least one of everything that can be changed. */
beforeEach(async () => {
  user = OWNER;
  await clearDatabase();
  await prisma.blockDefinition.create({
    data: {
      id: "type",
      key: "quote",
      name: "Quote",
      layout: "stacked",
      fields: { create: [{ key: "words", label: "Words", fieldType: "text", order: 0, required: true, config: "{}" }] },
    },
  });
  await prisma.customTheme.create({ data: { id: "theme", name: "Moss", ...colors } as never });
  await prisma.tag.createMany({ data: [{ id: "tag-event", name: "Event", color: "#aa0000" }, { id: "tag-patch", name: "Patch", color: "#00aa00" }] });
  await prisma.page.create({ data: { id: "home", slug: "home", title: "Home", published: true, protected: true } });
  await prisma.page.create({
    data: {
      id: "guide",
      slug: "guide",
      title: "Guide",
      published: true,
      customThemeId: "theme",
      blocks: {
        create: [
          { id: "header", order: 0, type: "pageHeader", data: data({ heading: "Guide", description: "Start here." }) },
          { id: "grid", order: 1, type: "featureGrid", data: "{}" },
          { id: "rules", order: 2, type: "ruleList", data: "{}" },
          { id: "news", order: 3, type: "postList", data: "{}" },
          { id: "quote", order: 4, type: "custom", data: data({ words: "Dig." }), blockDefinitionId: "type" },
          { id: "table", order: 5, type: "table", data: data({ headers: ["A"], rows: [["1"]] }) },
        ],
      },
    },
  });
  const cardFields = { eyebrow: "", description: "Text.", icon: "hammer", blockId: "grid" };
  await prisma.feature.createMany({
    data: ["a", "b", "c"].map((name, order) => ({ ...cardFields, id: `card-${name}`, title: `Card ${name}`, order })),
  });
  // An empty introduction, as in the seeded "Getting started" steps.
  await prisma.ruleSection.create({ data: { id: "section", order: 0, title: "Conduct", description: "", blockId: "rules" } });
  await prisma.rule.createMany({
    data: ["one", "two"].map((name, order) => ({ id: `rule-${name}`, order, title: name, description: "Text.", sectionId: "section" })),
  });
  await prisma.post.create({
    data: {
      id: "post",
      slug: "opening",
      title: "Opening",
      excerpt: "We are open.",
      publishedAt: new Date("2026-05-01"),
      blockId: "news",
      tags: { connect: [{ id: "tag-event" }, { id: "tag-patch" }] },
    },
  });
  await prisma.navItem.createMany({
    data: [
      { id: "nav-home", label: "Home", href: "/", order: 0 },
      { id: "nav-more", label: "More", href: "/more", order: 1 },
      { id: "nav-guide", label: "Guide", pageId: "guide", order: 0, parentId: "nav-more" },
      { id: "nav-rules", label: "Rules", href: "/rules", order: 1, parentId: "nav-more" },
    ],
  });
  await prisma.contentBlock.create({ data: { key: "hero.name", value: "JASS" } });
  await prisma.siteSettings.create({ data: { id: "singleton" } });
});

afterAll(async () => {
  await clearDatabase();
  await prisma.$disconnect();
});

/** One change after the other through the same routes the admin pages use. */
async function changeEverything() {
  await ok(card.PUT, { move: "up" }, { id: "card-c" });
  await ok(card.PUT, { title: "Renamed", href: "/rules" }, { id: "card-a" });
  await ok(card.DELETE, {}, { id: "card-b" });
  const newCard = await ok(cards.POST, { blockId: "grid", eyebrow: "New", title: "Card d", description: "Text.", icon: "hammer" });
  await ok(card.PUT, { move: "up" }, { id: newCard.id });

  await ok(rule.PUT, { move: "down" }, { id: "rule-one" });
  await ok(rules.POST, { sectionId: "section", title: "three", description: "Text." });
  await ok(rule.DELETE, {}, { id: "rule-two" });
  const newSection = await ok(sections.POST, { blockId: "rules", title: "Building", description: "" });
  await ok(section.PUT, { move: "up" }, { id: newSection.id });
  await ok(section.PUT, { title: "Behavior" }, { id: "section" });
  await ok(section.DELETE, {}, { id: "section" });

  await ok(post.PUT, { tagIds: ["tag-patch"], title: "We are open" }, { id: "post" });
  await ok(tag.DELETE, {}, { id: "tag-event" });
  const newTag = await ok(tags.POST, { name: "Contest", color: "#0000aa" });
  await ok(tag.PUT, { name: "Competition" }, { id: newTag.id });
  await ok(posts.POST, { blockId: "news", slug: "contest", tagIds: [newTag.id], title: "Contest", excerpt: "Build!", publishedAt: "2026-06-01" });
  await ok(post.DELETE, {}, { id: "post" });

  await ok(block.PUT, { data: { heading: "The guide", description: "Start here." } }, { id: "header" });
  await ok(block.PUT, { move: "down" }, { id: "header" });
  await ok(block.PUT, { data: { headers: ["A", "B"], rows: [["1", "2"]] } }, { id: "table" });
  await ok(blocks.POST, { pageId: "guide", type: "custom", blockDefinitionId: "type", data: { words: "Build." } });
  await ok(blocks.POST, { pageId: "home", type: "richText", data: { markdown: "Welcome." } });
  await ok(block.DELETE, {}, { id: "grid" });
  await ok(blockType.PUT, { name: "Saying" }, { id: "type" });
  await ok(blockTypes.POST, { key: "note", name: "Note", layout: "stacked", renderMode: "fields", remapThemeColors: false, fields: [{ key: "text", label: "Text", fieldType: "text", order: 0, required: false, config: {} }] });

  const newTheme = await ok(themes.POST, { name: "Clay", ...colors });
  await ok(page.PUT, { customThemeId: newTheme.id, title: "Handbook", slug: "handbook" }, { id: "guide" });
  await ok(theme.PUT, { name: "Fern", primary: "#abcdef" }, { id: "theme" });
  await ok(theme.DELETE, {}, { id: "theme" });
  const newPage = await ok(pages.POST, { title: "Old guide", slug: "old-guide", redirectUrl: "/handbook", firstBlock: "pageHeader" });

  await ok(navItem.PUT, { move: "down" }, { id: "nav-guide" });
  await ok(navItem.PUT, { parentId: null }, { id: "nav-rules" });
  await ok(navItems.POST, { label: "Old guide", pageId: newPage.id, parentId: "nav-more" });
  await ok(navItem.PUT, { label: "Start" }, { id: "nav-home" });
  await ok(page.DELETE, {}, { id: "guide" });
  await ok(navItem.DELETE, {}, { id: "nav-more" });

  await ok(text.PUT, { value: "A Simple Server" }, { key: "hero.name" });
  await ok(text.PUT, { value: "Come in." }, { key: "hero.tagline" });
  await ok(settings.PUT, { pageTitleSuffix: "JASS" });
  await ok(settings.PUT, { wikiHouseRules: "Be brief." });
}

describe("the change history", () => {
  it("brings the whole site back when every change is undone, and forward again when the undoing is", async () => {
    const start = await dumpContent();
    await changeEverything();
    const end = await dumpContent();
    const changes = await entriesNewestFirst();
    expect(changes.length).toBeGreaterThan(40);

    for (const entry of changes) {
      const { status, error } = await undo(entry.id);
      expect(status, `${entry.action} ${entry.entityType} ${entry.entityId}: ${error?.message}`).toBe(200);
    }
    expect(await dumpContent()).toEqual(start);

    const undoings = (await entriesNewestFirst()).slice(0, changes.length);
    for (const entry of undoings) {
      const { status, error } = await undo(entry.id);
      expect(status, `${entry.action} ${entry.entityType} ${entry.entityId}: ${error?.message}`).toBe(200);
    }
    expect(await dumpContent()).toEqual(end);
  });

  it("puts something deleted back behind what stood above it, wherever that is now", async () => {
    const places = async () => (await prisma.feature.findMany({ where: { blockId: "grid" }, orderBy: { order: "asc" } })).map(({ id, order }) => [id, order]);
    await ok(card.DELETE, {}, { id: "card-b" });
    expect(await places()).toEqual([["card-a", 0], ["card-c", 1]]);
    const deletion = await latestEntry();
    const added = await ok(cards.POST, { blockId: "grid", eyebrow: "", title: "First", description: "Text.", icon: "hammer" });
    await ok(card.PUT, { move: "up" }, { id: added.id });
    await ok(card.PUT, { move: "up" }, { id: added.id });

    expect((await undo(deletion)).status).toBe(200);
    expect(await places()).toEqual([[added.id, 0], ["card-a", 1], ["card-b", 2], ["card-c", 3]]);
  });

  it("restores only what the entry changed and keeps later edits of other fields", async () => {
    await ok(card.PUT, { title: "Renamed" }, { id: "card-a" });
    const renaming = await latestEntry();
    await ok(card.PUT, { description: "Better text." }, { id: "card-a" });

    expect((await undo(renaming)).status).toBe(200);
    expect(await prisma.feature.findUnique({ where: { id: "card-a" } })).toMatchObject({ title: "Card a", description: "Better text." });
  });

  it("asks before it discards a later edit of the same field", async () => {
    await ok(card.PUT, { title: "Second" }, { id: "card-a" });
    const second = await latestEntry();
    await ok(card.PUT, { title: "Third" }, { id: "card-a" });

    expect(await undo(second)).toMatchObject({ status: 409, error: { code: "changed_since" } });
    expect((await prisma.feature.findUnique({ where: { id: "card-a" } }))?.title).toBe("Third");
    expect((await undo(second, { confirm: true })).status).toBe(200);
    expect((await prisma.feature.findUnique({ where: { id: "card-a" } }))?.title).toBe("Card a");
  });

  it("asks before it removes something that has been added to since", async () => {
    const created = await ok(pages.POST, { title: "Events", slug: "events" });
    const creation = await latestEntry();
    await ok(blocks.POST, { pageId: created.id, type: "richText", data: { markdown: "Soon." } });

    expect(await undo(creation)).toMatchObject({ status: 409, error: { code: "changed_since" } });
    expect((await undo(creation, { confirm: true })).status).toBe(200);
    expect(await prisma.page.findUnique({ where: { id: created.id } })).toBeNull();

    // What was added is in the entry of the removal, so nothing is lost for good.
    expect((await undo(await latestEntry())).status).toBe(200);
    expect(await prisma.block.count({ where: { pageId: created.id } })).toBe(1);
  });

  it("restores fields that only make sense together as one", async () => {
    await ok(block.PUT, { data: { headers: ["A", "B"], rows: [["1", "2"]] } }, { id: "table" });
    await ok(block.PUT, { data: { headers: ["A", "B"], rows: [["1", "2"], ["3", "4"]] } }, { id: "table" });
    const secondRow = await latestEntry();
    await ok(block.PUT, { data: { headers: ["A", "B", "C"], rows: [["1", "2", "x"], ["3", "4", "x"]] } }, { id: "table" });

    // The entry changed only the rows. Taken back alone, they would have two cells under three headers.
    expect((await undo(secondRow, { confirm: true })).status).toBe(200);
    const table = await prisma.block.findUniqueOrThrow({ where: { id: "table" } });
    expect(JSON.parse(table.data)).toMatchObject({ headers: ["A", "B"], rows: [["1", "2"]] });
  });

  it("leaves nothing behind when it is refused halfway", async () => {
    await ok(page.DELETE, {}, { id: "guide" });
    const deletion = await latestEntry();
    await ok(pages.POST, { title: "Guide", slug: "guide" });
    const before = [await dumpContent(), await prisma.auditLogEntry.count()];

    expect(await undo(deletion)).toMatchObject({ status: 409, error: { code: "conflict" } });
    expect([await dumpContent(), await prisma.auditLogEntry.count()]).toEqual(before);
  });

  it("puts a page back into its menu, and a theme back on its pages", async () => {
    await ok(navItems.POST, { label: "Map", href: "/map", parentId: "nav-more" });
    await ok(navItem.PUT, { move: "down" }, { id: "nav-guide" });
    const start = await dumpContent();
    const menu = async () => (await prisma.navItem.findMany({ where: { parentId: "nav-more" }, orderBy: { order: "asc" } })).map(({ label, order }) => [label, order]);

    await ok(page.DELETE, {}, { id: "guide" });
    const withoutGuide = await latestEntry();
    expect(await menu()).toEqual([["Rules", 0], ["Map", 1]]);
    await ok(navItem.DELETE, {}, { id: "nav-rules" });
    const withoutRules = await latestEntry();
    // In the wrong order: what stood above the page's entry isn't back yet.
    expect((await undo(withoutGuide)).status).toBe(200);
    expect((await undo(withoutRules)).status).toBe(200);
    expect(await dumpContent()).toEqual(start);

    await ok(theme.DELETE, {}, { id: "theme" });
    expect((await prisma.page.findUniqueOrThrow({ where: { id: "guide" } })).customThemeId).toBeNull();
    expect((await undo(await latestEntry())).status).toBe(200);
    expect(await dumpContent()).toEqual(start);
  });

  it("says what is missing because it has been deleted since", async () => {
    const picture = `/api/uploads/images/${"a".repeat(40)}.png`;
    await ok(blocks.POST, { pageId: "guide", type: "richText", data: { markdown: `![A castle](${picture})` } });
    await ok(page.DELETE, {}, { id: "guide" });
    const deletion = await latestEntry();
    await ok(theme.DELETE, {}, { id: "theme" });
    await ok(tag.DELETE, {}, { id: "tag-event" });
    await ok(navItem.DELETE, {}, { id: "nav-more" });

    const { status, data } = await undo(deletion);
    expect(status).toBe(200);
    expect(data?.notes).toEqual([
      expect.stringContaining("“Guide” is back without its own theme"),
      expect.stringContaining("“Opening” is back without a tag"),
      expect.stringContaining("“Guide” is now at the end of the menu"),
      expect.stringContaining("A picture in it has been deleted since"),
    ]);
  });

  it("takes back a text although the type of its block has got a required field since", async () => {
    await ok(block.PUT, { data: { words: "Build." } }, { id: "quote" });
    const edit = await latestEntry();
    const field = { fieldType: "text", required: true, config: {} };
    await ok(blockType.PUT, { fields: [{ ...field, key: "words", label: "Words", order: 0 }, { ...field, key: "author", label: "Author", order: 1 }] }, { id: "type" });

    expect((await undo(edit)).status).toBe(200);
    expect(JSON.parse((await prisma.block.findUniqueOrThrow({ where: { id: "quote" } })).data)).toEqual({ words: "Dig." });
  });

  it("says why an entry can't be undone, and changes nothing", async () => {
    await ok(card.PUT, { title: "Renamed" }, { id: "card-a" });
    const unreadable = await latestEntry();
    await prisma.auditLogEntry.update({ where: { id: unreadable }, data: { before: '{"id":"card' } });

    await ok(card.DELETE, {}, { id: "card-b" });
    const outdated = await latestEntry();
    const { before } = await prisma.auditLogEntry.findUniqueOrThrow({ where: { id: outdated } });
    await prisma.auditLogEntry.update({ where: { id: outdated }, data: { before: data({ ...JSON.parse(before as string), shape: "round" }) } });

    const type = { key: "note", name: "Note", layout: "stacked", renderMode: "fields", remapThemeColors: false, fields: [{ key: "text", label: "Text", fieldType: "text", order: 0, required: false, config: {} }] };
    const { id, key } = await prisma.blockDefinition.findUniqueOrThrow({ where: { id: (await ok(blockTypes.POST, type)).id } });
    await ok(blockType.DELETE, {}, { id });
    const keyTaken = await latestEntry();
    await prisma.blockDefinition.create({ data: { key, name: "Another one", layout: "stacked" } });

    // Without what they had, the page and the post would only lose what they have now.
    await ok(page.PUT, { theme: "end" }, { id: "guide" });
    const themeGone = await latestEntry();
    await ok(theme.DELETE, {}, { id: "theme" });
    await prisma.post.update({ where: { id: "post" }, data: { tags: { set: { id: "tag-event" } } } });
    await ok(post.PUT, { tagIds: ["tag-patch"] }, { id: "post" });
    const tagGone = await latestEntry();
    await ok(tag.DELETE, {}, { id: "tag-event" });

    const content = [await dumpContent(), await prisma.auditLogEntry.count()];
    for (const entry of [unreadable, outdated, keyTaken, themeGone, tagGone]) expect(await undo(entry)).toMatchObject({ status: 409, error: { code: "conflict" } });
    expect([await dumpContent(), await prisma.auditLogEntry.count()]).toEqual(content);
  });

  it("undoes the entries of one change together or not at all", async () => {
    const start = await dumpContent();
    await ok(card.PUT, { title: "Renamed" }, { id: "card-a" });
    await ok(card.DELETE, {}, { id: "card-b" });
    await prisma.auditLogEntry.updateMany({ data: { changeId: "change" } });
    await ok(card.PUT, { title: "Renamed again" }, { id: "card-a" });

    const changed = await dumpContent();
    expect(await call(undoSeveral, { changeId: "change" })).toMatchObject({ status: 409, error: { code: "changed_since" } });
    expect(await dumpContent()).toEqual(changed);

    expect(await call(undoSeveral, { changeId: "change", confirm: true })).toMatchObject({ status: 200, data: { undone: 2 } });
    expect(await dumpContent()).toEqual(start);

    const undoing = await prisma.auditLogEntry.findMany({ where: { changeId: { not: null } }, distinct: ["changeId"] });
    expect(undoing).toHaveLength(2);
  });

  it("undoes the rest of a change somebody has already taken back a part of", async () => {
    const { id: added } = await ok(blocks.POST, { pageId: "guide", type: "richText", data: { markdown: "More." } });
    await ok(card.PUT, { title: "Renamed" }, { id: "card-a" });
    await prisma.auditLogEntry.updateMany({ data: { changeId: "change" } });
    await ok(block.DELETE, {}, { id: added });

    expect(await call(undoSeveral, { changeId: "change" })).toMatchObject({ status: 200, data: { undone: 1 } });
    expect((await prisma.feature.findUniqueOrThrow({ where: { id: "card-a" } })).title).toBe("Card a");
    expect(await call(undoSeveral, { changeId: "change" })).toMatchObject({ status: 409, error: { code: "conflict" } });
  });

  it("keeps old links working when a page gets another address, until that is undone", async () => {
    const start = await dumpContent();
    const forwards = async () =>
      (await prisma.page.findMany({ where: { redirectUrl: { not: null } }, orderBy: { slug: "asc" } })).map(({ slug, redirectUrl }) => `${slug} -> ${redirectUrl}`);

    await ok(page.PUT, { slug: "handbook" }, { id: "guide" });
    expect(await forwards()).toEqual(["guide -> /handbook"]);
    const { changeId } = await prisma.auditLogEntry.findFirstOrThrow({ where: { entityId: "guide" } });
    await ok(undoSeveral, { changeId });
    expect(await dumpContent()).toEqual(start);

    // There and back again: the first address is taken by the forwarding, which then has to go.
    await ok(page.PUT, { slug: "handbook" }, { id: "guide" });
    await ok(page.PUT, { slug: "manual" }, { id: "guide" });
    await ok(page.PUT, { slug: "guide" }, { id: "guide" });
    expect(await forwards()).toEqual(["handbook -> /manual", "manual -> /guide"]);

    // Nobody can have a link to a page that was never public.
    await prisma.page.create({ data: { id: "draft", slug: "draft", title: "Draft" } });
    await ok(page.PUT, { slug: "plan" }, { id: "draft" });
    expect(await forwards()).toHaveLength(2);
  });

  it("never hides a fixed page, not even by undoing", async () => {
    const isPublished = async () => (await prisma.page.findUniqueOrThrow({ where: { id: "home" } })).published;
    expect(await call(page.PUT, { published: false }, { id: "home" })).toMatchObject({ status: 409, error: { code: "conflict" } });
    expect(await isPublished()).toBe(true);

    await prisma.page.update({ where: { id: "home" }, data: { published: false } });
    await ok(page.PUT, { published: true }, { id: "home" });
    expect(await undo(await latestEntry())).toMatchObject({ status: 409, error: { code: "conflict" } });
    expect(await isPublished()).toBe(true);
  });

  it("undoes everything somebody did since a moment, except what others have worked on", async () => {
    user = ADMIN;
    const since = new Date().toISOString();
    await ok(card.PUT, { title: "By admin" }, { id: "card-a" });
    await ok(card.PUT, { title: "By admin" }, { id: "card-b" });
    await ok(card.PUT, { title: "By admin" }, { id: "card-c" });
    await prisma.auditLogEntry.update({ where: { id: await latestEntry() }, data: { before: "{" } });
    await ok(page.PUT, { title: "By admin" }, { id: "guide" });
    user = OWNER;
    await ok(card.PUT, { title: "By owner" }, { id: "card-b" });

    const answer = await call(undoSeveral, { actor: ADMIN.email, since });
    const left = { what: "Changed the card “By admin”" };
    expect(answer).toMatchObject({ status: 200, data: { undone: 2, left: [left, left] } });
    const titles = await prisma.feature.findMany({ orderBy: { id: "asc" }, select: { title: true } });
    expect(titles.map(({ title }) => title)).toEqual(["Card a", "By owner", "By admin"]);
    expect((await prisma.page.findUniqueOrThrow({ where: { id: "guide" } })).title).toBe("Guide");
  });

  it("no longer counts what is undone already, whatever has happened since", async () => {
    user = ADMIN;
    const everything = { actor: ADMIN.email, since: new Date().toISOString() };
    for (const title of ["One", "Two", "Three"]) await ok(card.PUT, { title }, { id: "card-a" });
    await ok(card.DELETE, {}, { id: "card-b" });
    await ok(card.PUT, { title: "Four" }, { id: "card-c" });

    user = OWNER;
    expect((await call(undoSeveral, everything)).data).toMatchObject({ undone: 5, left: [] });
    const undoing = await prisma.auditLogEntry.findFirstOrThrow({ where: { entityId: "card-c" }, orderBy: { createdAt: "desc" } });
    await ok(card.PUT, { title: "By owner" }, { id: "card-a" });
    await ok(card.DELETE, {}, { id: "card-b" });
    expect((await call(undoSeveral, everything)).data).toMatchObject({ undone: 0, left: [] });
    expect(await prisma.feature.findUnique({ where: { id: "card-b" } })).toBeNull();

    // Undoing the undo makes the change count again.
    expect((await undo(undoing.id)).status).toBe(200);
    expect((await call(undoSeveral, everything)).data).toMatchObject({ undone: 1, left: [] });
    expect((await prisma.feature.findUniqueOrThrow({ where: { id: "card-c" } })).title).toBe("Card c");
  });

  it("undoes a change as a whole although it began before that moment", async () => {
    await ok(card.PUT, { title: "Renamed" }, { id: "card-a" });
    await prisma.auditLogEntry.updateMany({ data: { createdAt: new Date("2026-01-01T00:00:00Z") } });
    await ok(card.PUT, { title: "Renamed" }, { id: "card-b" });
    await prisma.auditLogEntry.updateMany({ data: { changeId: "change" } });

    expect(await call(undoSeveral, { actor: OWNER.email, since: "2026-06-01T00:00:00Z" })).toMatchObject({ status: 200, data: { undone: 2, left: [] } });
    expect(await prisma.feature.count({ where: { title: "Renamed" } })).toBe(0);
  });

  it("keeps every list whole and stays true while many people work at once", async () => {
    await ok(card.DELETE, {}, { id: "card-b" });
    const deletion = await latestEntry();
    const orderBy = { order: "asc" } as const;
    let [oldCard, oldBlock] = ["card-c", "header"];

    for (let round = 0; round < 9; round++) {
      const move = round % 2 ? "up" : "down";
      const requests = [
        () => call(cards.POST, { blockId: "grid", eyebrow: "", title: `New ${round}`, description: "Text.", icon: "hammer" }),
        () => call(blocks.POST, { pageId: "guide", type: "richText", data: { markdown: `New ${round}` }, behind: "grid" }),
        () => call(card.PUT, { move }, { id: "card-a" }),
        () => call(card.PUT, { title: `Title ${round}` }, { id: "card-a" }),
        () => call(card.DELETE, {}, { id: oldCard }),
        () => call(block.PUT, { move }, { id: "rules" }),
        () => call(block.DELETE, {}, { id: oldBlock }),
        () => call(navItem.PUT, round % 3 ? { move } : { parentId: round % 2 ? "nav-more" : null }, { id: "nav-rules" }),
        () => undo(deletion),
      ];
      // Every round begins with another one of them: whatever comes later puts a list in order again and hides a mistake.
      const answers = await Promise.all([...requests.slice(round), ...requests.slice(0, round)].map((request) => request()));
      expect(answers.filter(({ status }) => status >= 500)).toEqual([]);
      oldCard = (await prisma.feature.findFirstOrThrow({ where: { title: `New ${round}` } })).id;
      oldBlock = (await prisma.block.findFirstOrThrow({ where: { data: data({ markdown: `New ${round}` }) } })).id;

      const lists = [
        (await prisma.block.findMany({ where: { pageId: "guide" }, orderBy })).map(blockSnapshot),
        (await prisma.feature.findMany({ where: { blockId: "grid" }, orderBy })).map(featureSnapshot),
        (await prisma.navItem.findMany({ where: { parentId: null }, orderBy })).map(navItemSnapshot),
        (await prisma.navItem.findMany({ where: { parentId: "nav-more" }, orderBy })).map(navItemSnapshot),
      ];
      for (const list of lists) expect(list.map(({ order }) => order)).toEqual(list.map((_, place) => place));

      // The last entry about something says what is stored now, except for its place: neighbors shift that.
      const stored = new Map(lists.flat().map((row) => [row.id, row]));
      const last = new Map((await entriesNewestFirst()).reverse().map(({ entityId, after }) => [entityId, after]));
      for (const [id, after] of last) expect({ ...stored.get(id), order: 0 }).toEqual({ ...JSON.parse(after ?? "{}"), order: 0 });
    }
  });

  it("holds an entry for every change and none for a save that changes nothing", async () => {
    await ok(card.PUT, { title: "Card a" }, { id: "card-a" });
    await ok(page.PUT, { title: "Guide" }, { id: "guide" });
    expect(await prisma.auditLogEntry.count()).toBe(0);
    await ok(card.PUT, { title: "Renamed" }, { id: "card-a" });
    expect(await prisma.auditLogEntry.findMany()).toMatchObject([{ entityType: "Feature", entityId: "card-a", action: "update", actorEmail: OWNER.email }]);
  });

  it("keeps the limits of the routes whose work it undoes", async () => {
    await ok(settings.PUT, { wikiHouseRules: "Be brief." });
    const houseRules = await latestEntry();
    await ok(card.PUT, { title: "Renamed" }, { id: "card-a" });
    const renaming = await latestEntry();

    user = ADMIN;
    expect((await undo(houseRules)).status).toBe(401);
    expect((await call(undoSeveral, { actor: OWNER.email, since: "2026-01-01T00:00:00Z" })).status).toBe(401);
    user = OWNER;
    await ok(settings.PUT, { editingEnabled: false });
    const locking = await latestEntry();
    expect((await undo(renaming)).status).toBe(403);
    expect((await undo(locking)).status).toBe(200);
    expect((await undo(renaming)).status).toBe(200);
    user = { ...ADMIN, role: "VISITOR" };
    expect((await undo(houseRules)).status).toBe(401);
  });
});
