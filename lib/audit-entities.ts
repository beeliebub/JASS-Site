import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
import {
  blockContentInclude,
  blockDefinitionSnapshot,
  blockSnapshot,
  blockWithContentSnapshot,
  contentBlockSnapshot,
  customThemeSnapshot,
  customThemeWithPagesSnapshot,
  featureSnapshot,
  navItemSnapshot,
  navItemWithChildrenSnapshot,
  pageContentInclude,
  pageSnapshot,
  pageWithContentSnapshot,
  postSnapshot,
  recordAuditLog,
  resourcePackSnapshot,
  ruleSectionSnapshot,
  ruleSectionWithRulesSnapshot,
  ruleSnapshot,
  siteSettingsSnapshot,
  tagSnapshot,
  uploadedImageSnapshot,
  userSnapshot,
  wikiKeySnapshot,
  type AuditEntityType,
  type TxClient,
} from "@/lib/audit-log";
import { closeGaps, idsAbove, inOrder, moveByOne, moveTo, putBack, type Direction, type OrderedList } from "@/lib/ordering";
import { findRedirectCycle } from "@/lib/page-redirects";
import { prisma } from "@/lib/prisma";
import { imagePath, isUploadedImageInUse, packPath } from "@/lib/uploads";
import {
  blockDefinitionCreateSchema,
  blockDefinitionEffectiveRenderSchema,
  buildDataSchemaFromDefinition,
} from "@/lib/validation/block-definitions";
import { featureUpdateSchema, postUpdateSchema, ruleSectionUpdateSchema, ruleUpdateSchema } from "@/lib/validation/content";
import { parseBlockData } from "@/lib/validation/blocks";
import {
  pageUpdateSchema,
  protectedPublishedChangeError,
  protectedRedirectChangeError,
  protectedSlugChangeError,
  serializeHeaderContent,
} from "@/lib/validation/pages";
import { userUpdateSchema } from "@/lib/validation/users";
import { siteSettingsUpdateSchema } from "@/lib/validation/site-settings";

/**
 * How each kind of thing on the site is read, put back and taken away as a
 * whole. Deleting (`removeWithHistory`) and undoing (lib/audit-undo.ts) both
 * work from these descriptions, so that whatever a deletion takes along is
 * exactly what an undo can bring back, under the same rules.
 */

export type HistoryContext = {
  /** Who does it now, which for an undo isn't who made the change. */
  actorEmail: string | null | undefined;
  actorId?: string | null;
  /** What is left to do with files once the change is stored: see `storeChange`. */
  afterwards?: ((tx: TxClient) => Promise<void>)[];
  /** Collects, in sentences for the person who clicked, what an undo couldn't bring back. */
  notes?: string[];
};

/** The reason, in words for the person who clicked, why something can't be
 * done. Thrown, never returned: whatever has been written by then has to go. */
export class RefusedError extends Error {
  constructor(
    message: string,
    /** For code that has to tell this refusal from others. */
    readonly code = "conflict",
  ) {
    super(message);
  }
}

export function refuse(message: string, code?: string): never {
  throw new RefusedError(message, code);
}

export const OUTDATED = "This entry no longer fits the way the site stores this kind of content, so it can't be undone.";

/** An action that is missing can't be undone; `impossible` says why. */
export type EntityDescription<Snapshot extends object> = {
  load(tx: TxClient, id: string): Promise<Snapshot | null>;
  /** The same with everything it contains, where that is more. */
  loadWhole?(tx: TxClient, id: string): Promise<Snapshot | null>;
  /** The list it has its place in, for everything an admin can move. Its
   * `order` is then left to lib/ordering.ts. */
  list?(snapshot: Snapshot): OrderedList;
  /** `target` is the current state with the old values laid over it. */
  update?(tx: TxClient, id: string, target: Snapshot, ctx: HistoryContext, current: Snapshot): Promise<unknown>;
  create?(tx: TxClient, id: string, snapshot: Snapshot, ctx: HistoryContext): Promise<unknown>;
  remove?(tx: TxClient, id: string, ctx: HistoryContext): Promise<unknown>;
  impossible?: string;
};

/** For everything whose name has to be unique. */
export async function requireFreeName(
  table: { findFirst(args: { where: { name: string; id: { not: string } } }): Promise<unknown> },
  id: string,
  name: string,
) {
  if (await table.findFirst({ where: { name, id: { not: id } } })) refuse(`The name “${name}” is already taken.`);
}

const map = <Row, Snapshot>(row: Row | null, snapshot: (row: Row) => Snapshot): Snapshot | null => (row ? snapshot(row) : null);

/**
 * The fields of `target` that differ from `current`, checked with the rules for
 * editing. Only what an undo writes is checked: a field that stays as it is may
 * be older than today's rules, and that is no reason to refuse.
 */
function changedFields<Snapshot extends object>(
  schema: { safeParse(value: unknown): { success: boolean } },
  target: Snapshot,
  current: Snapshot,
): Partial<Snapshot> {
  const changed = Object.fromEntries(
    Object.entries(target).filter(([key, value]) => !isDeepStrictEqual(value, (current as JsonObject)[key])),
  ) as Partial<Snapshot>;
  return schema.safeParse(changed).success ? changed : refuse(OUTDATED);
}

// ---------------------------------------------------------------------------
// Bringing back what a deletion took along.
//
// The rows come back exactly as they were. They are not checked again: they
// were on the site until that moment, and a single one that is older than
// today's rules would keep the whole page from coming back. What has to be
// checked is only whether everything they refer to is still there.
// ---------------------------------------------------------------------------

async function requireBlock(tx: TxClient, id: string) {
  const block = await tx.block.findUnique({ where: { id }, select: { id: true } });
  if (!block) refuse("The part of the page this belonged to no longer exists. Undo its deletion first.");
}

type RuleSectionState = ReturnType<typeof ruleSectionWithRulesSnapshot>;

async function createRuleSection(tx: TxClient, { rules = [], ...section }: RuleSectionState) {
  await tx.ruleSection.create({ data: section });
  for (const rule of rules) await tx.rule.create({ data: rule });
}

type PostState = ReturnType<typeof postSnapshot>;

async function requireFreePostSlug(tx: TxClient, id: string, slug: string) {
  if (await tx.post.findFirst({ where: { slug, id: { not: id } }, select: { id: true } })) {
    refuse(`Another post already has the address "${slug}".`);
  }
}

const existingTags = (tx: TxClient, ids: string[]) => tx.tag.findMany({ where: { id: { in: ids } }, select: { id: true } });

/** Tags that have been deleted since can't come back with the post. */
async function createPost(tx: TxClient, { tagIds, publishedAt, ...post }: PostState, ctx: HistoryContext) {
  await requireFreePostSlug(tx, post.id, post.slug);
  const tags = await existingTags(tx, tagIds);
  if (tags.length < tagIds.length) ctx.notes?.push(`The post “${post.title}” is back without a tag it had, because that has been deleted since.`);
  await tx.post.create({ data: { ...post, publishedAt: new Date(publishedAt), tags: { connect: tags } } });
}

type BlockState = ReturnType<typeof blockWithContentSnapshot>;

export async function requireBlockType(tx: TxClient, { type, blockDefinitionId }: Pick<BlockState, "type" | "blockDefinitionId">) {
  const definition = blockDefinitionId
    ? await tx.blockDefinition.findUnique({ where: { id: blockDefinitionId }, include: { fields: true } })
    : null;
  if (type === "custom" && !definition) refuse("The own block this was made from no longer exists. Undo its deletion first.");
  return definition;
}

/** `Block.data` as text. Unreadable data was recorded as the text it is. */
const storedData = (data: unknown) => (typeof data === "string" ? data : JSON.stringify(data));

/**
 * Old values have to fit the block's type as it is now, or visitors would see
 * its defaults instead. What doesn't fit today either, such as a required
 * field the type has got since, is no reason to refuse.
 */
async function checkedData(tx: TxClient, target: BlockState, current: BlockState): Promise<string> {
  const definition = await requireBlockType(tx, target);
  const parse = ({ type, data }: BlockState) =>
    definition ? buildDataSchemaFromDefinition(definition.fields, data).safeParse(data) : parseBlockData(type, data);
  const problemsOf = ({ error }: ReturnType<typeof parse>) => (error?.issues ?? []).map(({ path, message }) => [...path, message].join(" "));

  const parsed = parse(target);
  if (parsed.success) return JSON.stringify(parsed.data);
  const known = problemsOf(parse(current));
  return problemsOf(parsed).every((problem) => known.includes(problem)) ? storedData(target.data) : refuse(OUTDATED);
}

async function createBlock(tx: TxClient, snapshot: BlockState, ctx: HistoryContext) {
  const { features = [], ruleSections = [], posts = [], data, ...block } = snapshot;
  await requireBlockType(tx, block);
  await tx.block.create({ data: { ...block, data: storedData(data), updatedBy: ctx.actorEmail } });
  for (const card of features) await tx.feature.create({ data: card });
  for (const section of ruleSections) await createRuleSection(tx, section);
  for (const post of posts) await createPost(tx, post, ctx);
}

type NavItemState = ReturnType<typeof navItemWithChildrenSnapshot>;

const menuOf = ({ parentId }: Pick<NavItemState, "parentId">): OrderedList => ({ table: "navItem", parentId });

export async function requireNavTargets(tx: TxClient, { pageId, parentId }: Pick<NavItemState, "pageId" | "parentId">) {
  if (pageId && !(await tx.page.findUnique({ where: { id: pageId }, select: { id: true } }))) {
    refuse("The page this menu entry leads to no longer exists. Undo its deletion first.");
  }
  const parent = parentId ? await tx.navItem.findUnique({ where: { id: parentId } }) : null;
  if (parentId && (!parent || parent.parentId)) refuse("The menu this entry belonged to no longer exists.");
}

async function createNavItem(tx: TxClient, { children = [], ...item }: NavItemState) {
  for (const row of [item, ...children]) {
    await requireNavTargets(tx, row);
    await tx.navItem.create({ data: row });
  }
}

type PageState = Omit<ReturnType<typeof pageWithContentSnapshot>, "navItems"> & {
  /** With what stood above them, as `removeWithHistory` records it for an entry that is deleted alone. */
  navItems?: (NavItemState & { above?: string[] })[];
};

/** The rules between a page and the rest of the site, checked on the page as
 * it is going to be. Whoever puts an old page back leaves out its theme, which
 * may be gone and is then dropped. */
export async function requirePageFits(
  tx: TxClient,
  { id, slug, redirectUrl, customThemeId }: Pick<PageState, "id" | "slug" | "redirectUrl"> & { customThemeId?: string | null },
) {
  if (await tx.page.findFirst({ where: { slug, id: { not: id } }, select: { id: true } })) {
    refuse(`Another page already has the address "/${slug}".`);
  }
  if (customThemeId && !(await existingThemeId(tx, customThemeId))) refuse("This theme no longer exists. Choose another one.");
  const cycle = await findRedirectCycle(tx, { pageId: id, pageSlug: slug, redirectUrl });
  if (cycle) refuse(cycle);
}

/** A theme that has been deleted since can't come back with the page. */
async function existingThemeId(tx: TxClient, id: string | null) {
  return id && (await tx.customTheme.findUnique({ where: { id }, select: { id: true } })) ? id : null;
}

async function createPage(tx: TxClient, snapshot: PageState, ctx: HistoryContext) {
  const { blocks = [], navItems = [], ...page } = snapshot;
  await requirePageFits(tx, { ...page, customThemeId: null });
  const customThemeId = await existingThemeId(tx, page.customThemeId);
  if (customThemeId !== page.customThemeId) ctx.notes?.push(`The page “${page.title}” is back without its own theme, because that has been deleted since.`);
  await tx.page.create({
    data: {
      ...page,
      customThemeId,
      headerContent: serializeHeaderContent(page.headerContent) ?? null,
      updatedBy: ctx.actorEmail,
    },
  });
  for (const block of blocks) await createBlock(tx, block, ctx);
  for (const { above, ...item } of navItems) {
    const isLost = item.parentId !== null && !(await tx.navItem.findUnique({ where: { id: item.parentId }, select: { id: true } }));
    // Better at the end of the top level, where somebody sees it, than lost with a menu that is gone.
    const target = isLost ? { ...item, parentId: null } : item;
    await createNavItem(tx, target);
    if (isLost) {
      await moveTo(tx, menuOf(target), item.id, Infinity);
      ctx.notes?.push(`“${item.label}” is now at the end of the menu, because the entry it stood below has been deleted since.`);
    } else await putBack(tx, menuOf(target), item.id, { above, order: item.order });
  }
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

function fileExists(path: () => string): boolean {
  try {
    return fs.existsSync(path());
  } catch {
    return false; // the stored fingerprint is no valid file name
  }
}

function deleteFile(path: string) {
  try {
    fs.unlinkSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

/**
 * Makes one change in one transaction. The file of a deleted picture or pack
 * goes only once that is stored, because it couldn't come back if storing
 * fails, and in a transaction of its own, because the same file may have been
 * uploaded again by then.
 */
export async function storeChange<T>(ctx: HistoryContext, change: (tx: TxClient, ctx: HistoryContext) => Promise<T>): Promise<T> {
  const afterwards: NonNullable<HistoryContext["afterwards"]> = [];
  const result = await prisma.$transaction((tx) => change(tx, { ...ctx, afterwards }));
  for (const cleanUp of afterwards) {
    await prisma.$transaction(cleanUp).catch((error) => console.error("Could not delete a file that is no longer needed:", error));
  }
  return result;
}

// ---------------------------------------------------------------------------
// Every kind of entity
// ---------------------------------------------------------------------------

type EntityStates = {
  Page: PageState;
  Block: BlockState;
  NavItem: NavItemState;
  CustomTheme: ReturnType<typeof customThemeWithPagesSnapshot>;
  User: ReturnType<typeof userSnapshot>;
  ResourcePack: ReturnType<typeof resourcePackSnapshot>;
  SiteSettings: ReturnType<typeof siteSettingsSnapshot>;
  UploadedImage: ReturnType<typeof uploadedImageSnapshot>;
  Tag: ReturnType<typeof tagSnapshot>;
  BlockDefinition: ReturnType<typeof blockDefinitionSnapshot>;
  Feature: ReturnType<typeof featureSnapshot>;
  RuleSection: RuleSectionState;
  Rule: ReturnType<typeof ruleSnapshot>;
  Post: PostState;
  ContentBlock: ReturnType<typeof contentBlockSnapshot>;
  WikiKey: ReturnType<typeof wikiKeySnapshot>;
};

const entities: { [Type in AuditEntityType]: EntityDescription<EntityStates[Type]> } = {
  Page: {
    load: async (tx, id) => map(await tx.page.findUnique({ where: { id } }), pageSnapshot),
    async loadWhole(tx, id) {
      const whole: PageState | null = map(await tx.page.findUnique({ where: { id }, include: pageContentInclude }), pageWithContentSnapshot);
      for (const item of whole?.navItems ?? []) item.above = await idsAbove(tx, menuOf(item), item.id);
      return whole;
    },
    async update(tx, id, target, ctx, current) {
      const error =
        protectedSlugChangeError(current, target.slug) ??
        protectedRedirectChangeError(current, target.redirectUrl) ??
        protectedPublishedChangeError(current, target.published);
      if (error) refuse(error);
      await requirePageFits(tx, { ...target, customThemeId: null });
      // The address isn't part of the check: the fixed pages have addresses
      // that no other page may be given.
      const { headerContent, customThemeId, blocks: _blocks, navItems: _navItems, ...fields } = changedFields(
        pageUpdateSchema,
        { ...target, slug: current.slug },
        current,
      );
      if (customThemeId && !(await existingThemeId(tx, customThemeId))) refuse("The theme this page had no longer exists. Undo its deletion first.");
      await tx.page.update({
        where: { id },
        data: {
          ...fields,
          slug: target.slug,
          customThemeId,
          ...(headerContent === undefined ? {} : { headerContent: serializeHeaderContent(headerContent) }),
          updatedBy: ctx.actorEmail,
        },
      });
    },
    create: (tx, _id, snapshot, ctx) => createPage(tx, snapshot, ctx),
    async remove(tx, id) {
      const page = await tx.page.findUnique({ where: { id }, select: { protected: true } });
      if (page?.protected) refuse("This page is a fixed part of the site and can't be deleted.");
      // The database would only empty their `pageId`, which leaves menu
      // entries that lead nowhere.
      const where = { pageId: id };
      const menus = await tx.navItem.findMany({ where, distinct: "parentId" });
      await tx.navItem.deleteMany({ where });
      for (const item of menus) await closeGaps(tx, menuOf(item));
      await tx.page.delete({ where: { id } });
    },
  },

  Block: {
    list: (snapshot) => ({ table: "block", parentId: snapshot.pageId }),
    load: async (tx, id) => map(await tx.block.findUnique({ where: { id } }), blockSnapshot),
    loadWhole: async (tx, id) =>
      map(await tx.block.findUnique({ where: { id }, include: blockContentInclude }), blockWithContentSnapshot),
    async update(tx, id, target, ctx, current) {
      const data = isDeepStrictEqual(target.data, current.data) ? undefined : await checkedData(tx, target, current);
      await tx.block.update({ where: { id }, data: { data, updatedBy: ctx.actorEmail } });
    },
    async create(tx, _id, snapshot, ctx) {
      if (!(await tx.page.findUnique({ where: { id: snapshot.pageId }, select: { id: true } }))) {
        refuse("The page this block was on no longer exists. Undo the deletion of the page: its blocks come back with it.");
      }
      await createBlock(tx, snapshot, ctx);
    },
    remove: (tx, id) => tx.block.delete({ where: { id } }),
  },

  Feature: {
    list: (snapshot) => ({ table: "feature", parentId: snapshot.blockId }),
    load: async (tx, id) => map(await tx.feature.findUnique({ where: { id } }), featureSnapshot),
    update: (tx, id, target, _ctx, current) =>
      tx.feature.update({ where: { id }, data: changedFields(featureUpdateSchema, target, current) }),
    async create(tx, _id, snapshot) {
      await requireBlock(tx, snapshot.blockId);
      await tx.feature.create({ data: snapshot });
    },
    remove: (tx, id) => tx.feature.delete({ where: { id } }),
  },

  RuleSection: {
    list: (snapshot) => ({ table: "ruleSection", parentId: snapshot.blockId }),
    load: async (tx, id) => map(await tx.ruleSection.findUnique({ where: { id } }), ruleSectionSnapshot),
    loadWhole: async (tx, id) =>
      map(await tx.ruleSection.findUnique({ where: { id }, include: { rules: { orderBy: inOrder } } }), ruleSectionWithRulesSnapshot),
    async update(tx, id, target, _ctx, current) {
      const { rules: _rules, ...fields } = changedFields(ruleSectionUpdateSchema, target, current);
      await tx.ruleSection.update({ where: { id }, data: fields });
    },
    async create(tx, _id, snapshot) {
      await requireBlock(tx, snapshot.blockId);
      await createRuleSection(tx, snapshot);
    },
    remove: (tx, id) => tx.ruleSection.delete({ where: { id } }),
  },

  Rule: {
    list: (snapshot) => ({ table: "rule", parentId: snapshot.sectionId }),
    load: async (tx, id) => map(await tx.rule.findUnique({ where: { id } }), ruleSnapshot),
    update: (tx, id, target, _ctx, current) =>
      tx.rule.update({ where: { id }, data: changedFields(ruleUpdateSchema, target, current) }),
    async create(tx, _id, snapshot) {
      if (!(await tx.ruleSection.findUnique({ where: { id: snapshot.sectionId }, select: { id: true } }))) {
        refuse("The section this rule belonged to no longer exists. Undo its deletion first.");
      }
      await tx.rule.create({ data: snapshot });
    },
    remove: (tx, id) => tx.rule.delete({ where: { id } }),
  },

  Post: {
    load: async (tx, id) => map(await tx.post.findUnique({ where: { id }, include: { tags: true } }), postSnapshot),
    async update(tx, id, target, _ctx, current) {
      const { tagIds, publishedAt, ...fields } = changedFields(postUpdateSchema.omit({ tagIds: true, basedOn: true }), target, current);
      if (fields.slug) await requireFreePostSlug(tx, id, fields.slug);
      const tags = tagIds && (await existingTags(tx, tagIds));
      if (tags && tags.length < tagIds.length) refuse("A tag this post had no longer exists. Undo its deletion first.");
      await tx.post.update({
        where: { id },
        data: {
          ...fields,
          publishedAt: publishedAt && new Date(publishedAt),
          tags: tags && { set: tags },
        },
      });
    },
    async create(tx, _id, snapshot, ctx) {
      await requireBlock(tx, snapshot.blockId);
      await createPost(tx, snapshot, ctx);
    },
    remove: (tx, id) => tx.post.delete({ where: { id } }),
  },

  ContentBlock: {
    load: async (tx, key) => map(await tx.contentBlock.findUnique({ where: { key } }), contentBlockSnapshot),
    update: (tx, key, { value }, ctx) => tx.contentBlock.update({ where: { key }, data: { value, updatedBy: ctx.actorEmail } }),
    create: (tx, key, { value }, ctx) => tx.contentBlock.create({ data: { key, value, updatedBy: ctx.actorEmail } }),
    // Without a row the text falls back to its default in lib/site-config.ts.
    remove: (tx, key) => tx.contentBlock.delete({ where: { key } }),
  },

  NavItem: {
    list: menuOf,
    load: async (tx, id) => map(await tx.navItem.findUnique({ where: { id } }), navItemSnapshot),
    loadWhole: async (tx, id) =>
      map(await tx.navItem.findUnique({ where: { id }, include: { children: { orderBy: inOrder } } }), navItemWithChildrenSnapshot),
    async update(tx, id, { label, href, pageId, parentId }) {
      if (parentId && (await tx.navItem.count({ where: { parentId: id } })) > 0) {
        refuse("This menu entry has entries of its own now, so it can't move into another menu.");
      }
      await requireNavTargets(tx, { pageId, parentId });
      await tx.navItem.update({ where: { id }, data: { label, href, pageId, parentId } });
    },
    create: (tx, _id, snapshot) => createNavItem(tx, snapshot),
    remove: (tx, id) => tx.navItem.delete({ where: { id } }),
  },

  Tag: {
    load: async (tx, id) => map(await tx.tag.findUnique({ where: { id } }), tagSnapshot),
    async update(tx, id, { name, color }) {
      await requireFreeName(tx.tag, id, name);
      await tx.tag.update({ where: { id }, data: { name, color } });
    },
    async create(tx, id, snapshot) {
      await requireFreeName(tx.tag, id, snapshot.name);
      await tx.tag.create({ data: snapshot });
    },
    async remove(tx, id) {
      if ((await tx.post.count({ where: { tags: { some: { id } } } })) > 0) refuse("This tag is used by at least one post.");
      await tx.tag.delete({ where: { id } });
    },
  },

  CustomTheme: {
    load: async (tx, id) => map(await tx.customTheme.findUnique({ where: { id } }), customThemeSnapshot),
    loadWhole: async (tx, id) =>
      map(await tx.customTheme.findUnique({ where: { id }, include: { pages: { select: { id: true } } } }), customThemeWithPagesSnapshot),
    async update(tx, id, target) {
      await requireFreeName(tx.customTheme, id, target.name);
      await tx.customTheme.update({ where: { id }, data: target });
    },
    async create(tx, id, { pageIds = [], ...snapshot }, ctx) {
      await requireFreeName(tx.customTheme, id, snapshot.name);
      await tx.customTheme.create({ data: { ...snapshot, createdBy: ctx.actorEmail } });
      // A page that has been given another look since keeps that one.
      await tx.page.updateMany({ where: { id: { in: pageIds }, theme: null, customThemeId: null }, data: { customThemeId: id } });
    },
    remove: (tx, id) => tx.customTheme.delete({ where: { id } }),
  },

  BlockDefinition: {
    load: async (tx, id) =>
      map(await tx.blockDefinition.findUnique({ where: { id }, include: { fields: true } }), blockDefinitionSnapshot),
    async update(tx, id, target) {
      const { key: _key, fields, ...definition } = blockDefinitionData(target);
      await tx.blockFieldDefinition.deleteMany({ where: { blockDefinitionId: id } });
      await tx.blockDefinition.update({ where: { id }, data: { ...definition, fields } });
    },
    create: (tx, id, snapshot, ctx) =>
      tx.blockDefinition.create({ data: { id, ...blockDefinitionData(snapshot), createdBy: ctx.actorEmail } }),
    async remove(tx, id) {
      // Blocks only lose their reference when their own block goes, so nothing
      // in the database stops this from emptying live pages.
      const used = await tx.block.count({ where: { blockDefinitionId: id } });
      if (used > 0) refuse(`This own block is still on the site, in ${used === 1 ? "one place" : `${used} places`}. Delete it there first.`);
      await tx.blockDefinition.delete({ where: { id } });
    },
  },

  User: {
    load: async (tx, id) => map(await tx.user.findUnique({ where: { id } }), userSnapshot),
    async update(tx, id, { email, name, role }, ctx, current) {
      if (role !== current.role) {
        if (ctx.actorId === id) refuse("You can't change your own role.");
        if (current.role === "OWNER" && (await tx.user.count({ where: { role: "OWNER" } })) <= 1) {
          refuse("This is the last owner account. Make another owner first.");
        }
      }
      if (!userUpdateSchema.safeParse({ email, name, role }).success) refuse(OUTDATED);
      await tx.user.update({ where: { id }, data: { email, name, role } });
    },
    async remove(tx, id, ctx) {
      if (ctx.actorId === id) refuse("You can't delete your own account.");
      const user = await tx.user.findUnique({ where: { id }, select: { role: true } });
      if (user?.role === "OWNER" && (await tx.user.count({ where: { role: "OWNER" } })) <= 1) {
        refuse("This is the last owner account. Make another owner first.");
      }
      await tx.user.delete({ where: { id } });
    },
    impossible: "A deleted account can't come back, because its password is never kept in the history. Create a new account instead.",
  },

  WikiKey: {
    load: async (tx, id) => map(await tx.wikiKey.findUnique({ where: { id } }), wikiKeySnapshot),
    remove: (tx, id) => tx.wikiKey.delete({ where: { id } }),
    impossible: "A revoked key can't come back, because the key itself is never stored. Make a new one instead.",
  },

  ResourcePack: {
    load: async (tx, id) => map(await tx.resourcePack.findUnique({ where: { id } }), resourcePackSnapshot),
    update: (tx, id, { active }) => tx.resourcePack.update({ where: { id }, data: { active } }),
    async create(tx, id, snapshot) {
      if (!fileExists(() => packPath(snapshot.sha1))) refuse("The pack's file no longer exists. Upload it again instead.");
      await tx.resourcePack.create({ data: { ...snapshot, id } });
    },
    async remove(tx, id, ctx) {
      const { sha1 } = await tx.resourcePack.delete({ where: { id } });
      ctx.afterwards?.push(async (later) => {
        if (!(await later.resourcePack.findUnique({ where: { sha1 } }))) deleteFile(packPath(sha1));
      });
    },
  },

  UploadedImage: {
    load: async (tx, id) => map(await tx.uploadedImage.findUnique({ where: { id } }), uploadedImageSnapshot),
    async create(tx, id, snapshot) {
      if (!fileExists(() => imagePath(snapshot.sha1, snapshot.ext))) refuse("The picture's file no longer exists. Upload it again instead.");
      await tx.uploadedImage.create({ data: { ...snapshot, id } });
    },
    async remove(tx, id, ctx) {
      const image = await tx.uploadedImage.findUniqueOrThrow({ where: { id } });
      if (await isUploadedImageInUse(tx, image)) refuse("This picture is still used on the site.");
      await tx.uploadedImage.delete({ where: { id } });
      ctx.afterwards?.push(async (later) => {
        if (!(await later.uploadedImage.findUnique({ where: { sha1: image.sha1 } }))) deleteFile(imagePath(image.sha1, image.ext));
      });
    },
  },

  SiteSettings: {
    load: async (tx, id) => map(await tx.siteSettings.findUnique({ where: { id } }), siteSettingsSnapshot),
    async update(tx, id, { id: _id, ...target }, ctx) {
      if (!siteSettingsUpdateSchema.safeParse(target).success) refuse(OUTDATED);
      for (const imageId of [target.faviconImageId, target.embedImageId]) {
        if (imageId && !(await tx.uploadedImage.findUnique({ where: { id: imageId }, select: { id: true } }))) {
          refuse("The picture this setting used no longer exists.");
        }
      }
      await tx.siteSettings.update({ where: { id }, data: { ...target, updatedBy: ctx.actorEmail } });
    },
    impossible: "The site always has settings. Change them back under Admin > Settings.",
  },
};

function blockDefinitionData({ id: _id, ...snapshot }: ReturnType<typeof blockDefinitionSnapshot>) {
  const { fields, ...definition } = snapshot;
  if (!blockDefinitionCreateSchema.safeParse(snapshot).success || !blockDefinitionEffectiveRenderSchema.safeParse(snapshot).success) {
    refuse(OUTDATED);
  }
  return { ...definition, fields: { create: fields.map(blockFieldRow) } };
}

/** A field of an own block the way the database stores it. */
export function blockFieldRow<Field extends { config: unknown }>(field: Field) {
  return { ...field, config: JSON.stringify(field.config) };
}

export type JsonObject = Record<string, unknown>;

/** One table for all types: each row of it only ever sees snapshots of its own type. */
export function describeEntity(entityType: string): EntityDescription<JsonObject> {
  if (!Object.hasOwn(entities, entityType)) refuse(`Entries about "${entityType}" can't be undone.`);
  return entities[entityType as AuditEntityType] as unknown as EntityDescription<JsonObject>;
}

/**
 * Deletes something and records it with everything that went with it and,
 * where it had a place in a list, with what stood above it. False if it
 * doesn't exist; a `RefusedError` says why it can't be deleted.
 */
export async function removeWithHistory(
  tx: TxClient,
  entityType: AuditEntityType,
  id: string,
  ctx: HistoryContext,
  changeId?: string,
): Promise<boolean> {
  const entity = describeEntity(entityType);
  const snapshot = await (entity.loadWhole ?? entity.load)(tx, id);
  if (!snapshot) return false;
  if (!entity.remove) refuse(entity.impossible ?? "This can't be deleted.");

  const list = entity.list?.(snapshot);
  const before = list ? { ...snapshot, above: await idsAbove(tx, list, id) } : snapshot;
  await entity.remove(tx, id, ctx);
  if (list) await closeGaps(tx, list);
  await recordAuditLog(tx, { entityType, entityId: id, action: "delete", before, after: null, actorEmail: ctx.actorEmail, changeId });
  return true;
}

/** Swaps something with its neighbor and records that. Returns the ids of the
 * whole list in their new sequence, or null if it doesn't exist. */
export async function moveWithHistory(
  tx: TxClient,
  entityType: AuditEntityType,
  id: string,
  direction: Direction,
  ctx: HistoryContext,
): Promise<string[] | null> {
  const entity = describeEntity(entityType);
  const snapshot = await entity.load(tx, id);
  if (!snapshot) return null;
  if (!entity.list) refuse("This has no place in a list.");

  const { from, to, ids } = await moveByOne(tx, entity.list(snapshot), id, direction);
  if (from !== to) {
    await recordAuditLog(tx, {
      entityType,
      entityId: id,
      action: "update",
      before: { ...snapshot, order: from },
      after: { ...snapshot, order: to },
      actorEmail: ctx.actorEmail,
    });
  }
  return ids;
}
