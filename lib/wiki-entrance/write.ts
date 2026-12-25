import { randomUUID } from "node:crypto";
import type { Feature } from "@/app/generated/prisma/client";
import type { FieldError } from "@/lib/api-response";
import { describeEntity, removeWithHistory } from "@/lib/audit-entities";
import {
  blockSnapshot,
  featureSnapshot,
  pageSnapshot,
  recordAuditLog,
  type AuditEntityType,
  type TxClient,
} from "@/lib/audit-log";
import { moveBehind, nextPlace, type OrderedList } from "@/lib/ordering";
import { SITE_SETTINGS_ID } from "@/lib/site-settings";
import { changedLines } from "@/lib/text-diff";
import {
  isWikiTextBlockType,
  WIKI_LIMITS,
  type WikiPageCreate,
  type WikiPageUpdate,
  type WikiTextBlockType,
} from "@/lib/validation/wiki";
import { checkBlockData, issue, replaceInTexts, sameData, type BlockData } from "@/lib/wiki-entrance/block-data";
import { checkDrawing } from "@/lib/wiki-entrance/drawing";
import { wikiKeyActor, type WikiKeyIdentity } from "@/lib/wiki-entrance/key";
import {
  countWikiPages,
  editableBlock,
  loadWikiPage,
  loadWikiPages,
  storedBlockData,
  textsOfBlock,
  wikiPageRevision,
  type WikiBlockRow,
  type WikiPageRow,
} from "@/lib/wiki-entrance/read";
import { refusedTexts, unseenIn } from "@/lib/wiki-entrance/text-rules";
import {
  linkTargetsIn,
  loadLinkTargets,
  newWarnings,
  sectionsOf,
  textWarnings,
  type LinkTargets,
  type WikiWarning,
} from "@/lib/wiki-entrance/warnings";

/**
 * How the wiki entrance (app/api/wiki/**) changes pages.
 *
 * Both functions work inside one transaction, check the whole request before
 * their first write, and report a refusal by returning it.
 */

/** What was done, or in a dry run would be, in the words of the guide. */
export type WikiChange = {
  what: "page" | "block" | "card";
  id: string | null;
  /** Of a block. */
  type?: string;
  /** Of a card. */
  title?: string;
  action: "created" | "changed" | "added" | "removed";
  /** The fields that got a new value; "place" if it was moved. */
  fields?: string[];
  /** Only in a dry run: what somebody who has to agree wants to see, line by line for each field. */
  diff?: Record<string, string>;
};

export type WikiWriteOutcome =
  /** `page` is null after a dry run. */
  | { kind: "done"; page: WikiPageRow | null; targets: LinkTargets; changes: WikiChange[]; warnings: WikiWarning[] }
  | { kind: "missing" }
  | { kind: "stale" }
  | { kind: "slug-taken" }
  | { kind: "revoked" }
  | { kind: "locked" }
  | { kind: "daily-limit" }
  | { kind: "invalid"; issues: FieldError[] };

const DAY_MS = 24 * 60 * 60 * 1000;

/** What may have changed since the request came in: the key could have been
 * revoked and editing locked while it waited for its turn. */
async function refusedNow(tx: TxClient, key: WikiKeyIdentity): Promise<WikiWriteOutcome | null> {
  if (!(await tx.wikiKey.findUnique({ where: { id: key.id }, select: { id: true } }))) return { kind: "revoked" };
  const settings = await tx.siteSettings.findUnique({ where: { id: SITE_SETTINGS_ID }, select: { editingEnabled: true } });
  return settings?.editingEnabled === false ? { kind: "locked" } : null;
}

/** Keeps a run that has gone wrong from burying the history, and with it the
 * way back, under thousands of entries. */
async function exceedsDailyLimit(tx: TxClient, actorEmail: string, planned: number): Promise<boolean> {
  const made = await tx.auditLogEntry.count({ where: { actorEmail, createdAt: { gte: new Date(Date.now() - DAY_MS) } } });
  return made + planned > WIKI_LIMITS.historyEntriesPerDay;
}

// ---------------------------------------------------------------------------
// Creating a page
// ---------------------------------------------------------------------------

/** What belongs on every page and is easily forgotten. */
function layoutWarnings(title: string, blocks: readonly { type: string; data: BlockData | null }[]): WikiWarning[] {
  const headers = blocks.filter((block) => block.type === "pageHeader");
  const messages: string[] = [];
  if (headers.length === 0) messages.push("The page has no pageHeader, so readers see no title on it.");
  if (headers.length > 1) messages.push("The page has more than one pageHeader. One is enough, at the top.");
  if (headers.length > 0 && blocks[0].type !== "pageHeader") messages.push("The pageHeader belongs at the top, before all other blocks.");
  if (headers.length === 1 && headers[0].data?.heading !== title) {
    messages.push("The page's `title` and the `heading` of its pageHeader differ. Both should be the name of the topic.");
  }
  return messages.map((message) => ({ field: "blocks", message }));
}

const NO_DESCRIPTION = {
  field: "metaDescription",
  message: "Without it, search results and link previews show no description.",
};

/** New pages always start hidden; publishing one is left to a person. */
export async function createWikiPage(tx: TxClient, body: WikiPageCreate, key: WikiKeyIdentity): Promise<WikiWriteOutcome> {
  const refused = await refusedNow(tx, key);
  if (refused) return refused;

  const known = new Set<string>();
  const checked = body.blocks.map(({ type, data }, index) => checkBlockData(type, {}, data, `blocks.${index}.data`, known));
  const issues = [
    ...refusedTexts({ title: body.title, metaDescription: body.metaDescription }, "page", known),
    ...checked.flatMap((result) => (result.ok ? [] : result.issues)),
  ];
  const blocks = checked.flatMap((result, index) => (result.ok ? [{ type: body.blocks[index].type, data: result.data }] : []));
  if (JSON.stringify(blocks).length > WIKI_LIMITS.charactersPerPage) issues.push(issue("blocks", PAGE_TOO_LONG));
  if ((await countWikiPages(tx)) >= WIKI_LIMITS.pages) {
    issues.push(issue("(root)", `The wiki already has ${WIKI_LIMITS.pages} pages, the most it can hold. Add to an existing page.`));
  }
  if (issues.length > 0) return { kind: "invalid", issues };
  const drawing = checkDrawing([], blocks.map(({ data }) => data));
  if (drawing.issues.length > 0) return { kind: "invalid", issues: drawing.issues };

  if (await tx.page.findUnique({ where: { slug: body.slug }, select: { id: true } })) return { kind: "slug-taken" };
  const actorEmail = wikiKeyActor(key);
  if (await exceedsDailyLimit(tx, actorEmail, 1)) return { kind: "daily-limit" };

  const targets = new Map(await loadLinkTargets(tx)).set(body.slug, { published: false, sections: sectionsOf(blocks) });
  const warnings = [
    ...(body.metaDescription ? [] : [NO_DESCRIPTION]),
    ...layoutWarnings(body.title, blocks),
    ...drawing.warnings,
    ...blocks.flatMap(({ data }, index) => textWarnings(`blocks.${index}.data`, data, { slug: body.slug, targets })),
  ];
  const changes: WikiChange[] = [
    { what: "page", id: null, action: "created" },
    ...blocks.map(({ type }) => ({ what: "block", id: null, type, action: "added" }) as const),
  ];
  if (body.dryRun) return { kind: "done", page: null, targets, changes, warnings };

  const { id } = await tx.page.create({
    data: {
      slug: body.slug,
      title: body.title,
      metaDescription: body.metaDescription || null,
      published: false,
      updatedBy: actorEmail,
      blocks: {
        create: blocks.map(({ type, data }, order) => ({ type, order, data: JSON.stringify(data), updatedBy: actorEmail })),
      },
    },
  });
  // One entry for the page with everything on it, because that is what it is:
  // one step, which is also undone in one.
  const after = await describeEntity("Page").loadWhole?.(tx, id);
  await recordAuditLog(tx, { entityType: "Page", entityId: id, action: "create", before: null, after, actorEmail });

  const page = await reload(tx, id);
  const ids = [id, ...page.blocks.map((block) => block.id)];
  return { kind: "done", page, targets, changes: changes.map((change, index) => ({ ...change, id: ids[index] })), warnings };
}

/** Read back inside the transaction: the revision handed out must describe
 * this change and nothing that somebody else saves right after it. */
async function reload(tx: TxClient, id: string): Promise<WikiPageRow> {
  const page = await loadWikiPage(tx, id);
  if (!page) throw new Error(`Wiki page ${id} disappeared inside its own transaction.`);
  return page;
}

// ---------------------------------------------------------------------------
// Changing a page: what is asked for
// ---------------------------------------------------------------------------

type CardFields = Pick<Feature, "eyebrow" | "title" | "description" | "icon" | "href">;
type After = string | null | undefined;

type BlockUpdate = { row: WikiBlockRow; before: BlockData; data: BlockData; after: After; field: string };
type NewBlock = { type: WikiTextBlockType; data: BlockData; after: After; field: string };
type CardUpdate = { row: Feature; fields: Partial<CardFields>; after: After; field: string };
type NewCard = { grid: WikiBlockRow; fields: CardFields; after: After; field: string };

const OTHER_GRID =
  "That grid has no card with this id. A card stays in its grid: to bring it into another one, add it there with `newCards` and take it out here with `removeCards`.";

const PAGE_TOO_LONG =
  `A page can hold ${WIKI_LIMITS.charactersPerPage / 1024} KiB of blocks and cards. Move part of it to a page of its own.`;

const size = (blocks: readonly { data: unknown }[], cards: readonly Partial<CardFields>[]) =>
  JSON.stringify([blocks.map(({ data }) => data), cards.map(({ eyebrow, title, description, icon, href }) => [eyebrow, title, description, icon, href])]).length;

/** Everything the request asks for, checked against the page it was written
 * for. Nothing has been written when this returns. */
function planUpdate(page: WikiPageRow, body: WikiPageUpdate) {
  const { blocks = [], newBlocks = [], removeBlocks = [], cards = [], newCards = [], removeCards = [] } = body;
  const known = unseenIn([page.title, page.metaDescription ?? "", ...page.blocks.flatMap(textsOfBlock)]);
  const issues: FieldError[] = refusedTexts(
    { title: body.title, metaDescription: body.metaDescription, cards, newCards },
    "(root)",
    known,
  ).map((found) => ({ ...found, field: found.field.replace("(root).", "") }));
  const notes: WikiWarning[] = [];

  // The page itself ----------------------------------------------------------
  const pageFields: Partial<Pick<WikiPageRow, "title" | "metaDescription" | "published">> = {};
  if (body.title !== undefined && body.title !== page.title) pageFields.title = body.title;
  if (body.metaDescription !== undefined && (body.metaDescription || null) !== page.metaDescription) {
    pageFields.metaDescription = body.metaDescription || null;
  }
  if (body.published === false && page.published) pageFields.published = false;
  if (pageFields.published === false && page.protected) {
    issues.push(issue("published", "This page is a fixed part of the site and cannot be hidden."));
  }

  // Blocks -------------------------------------------------------------------
  const rows = new Map(page.blocks.map((row) => [row.id, row]));
  const findBlock = (id: string, field: string) => {
    const row = rows.get(id);
    if (!row) issues.push(issue(field, "This page has no block with that id."));
    return row;
  };
  const checkAfter = (after: After, field: string, self?: string) => {
    if (!after) return;
    if (after === self) issues.push(issue(`${field}.after`, "A block cannot stand behind itself."));
    else findBlock(after, `${field}.after`);
  };

  const blockUpdates: BlockUpdate[] = [];
  for (const [index, change] of blocks.entries()) {
    const field = `blocks.${index}`;
    const row = findBlock(change.id, `${field}.id`);
    if (!row) continue;
    checkAfter(change.after, field, row.id);
    if (change.data === undefined && change.replace === undefined) {
      blockUpdates.push({ row, before: {}, data: {}, after: change.after, field });
      continue;
    }

    const block = editableBlock(row);
    if (!block) {
      issues.push(issue(`${field}.id`, `The text of this ${row.type} block can only be changed by a person, in the browser.`));
      continue;
    }
    let data = change.data ?? {};
    if (change.replace) {
      const replaced = replaceInTexts(block.data, change.replace, `${field}.replace`);
      if (!replaced.ok) {
        issues.push(...replaced.issues);
        continue;
      }
      const both = Object.keys(replaced.change).filter((name) => Object.hasOwn(data, name));
      if (both.length > 0) {
        issues.push(issue(field, `Change ${both.map((name) => `\`${name}\``).join(", ")} with \`data\` or with \`replace\`, not with both.`));
        continue;
      }
      data = { ...data, ...replaced.change };
    }
    const checked = checkBlockData(block.type, block.data, data, `${field}.data`, known);
    if (checked.ok) blockUpdates.push({ row, before: block.data, data: checked.data, after: change.after, field });
    else issues.push(...checked.issues);
  }

  const blockRemovals: WikiBlockRow[] = [];
  for (const [index, id] of removeBlocks.entries()) {
    const field = `removeBlocks.${index}`;
    const row = findBlock(id, field);
    if (!row) continue;
    if (isWikiTextBlockType(row.type)) blockRemovals.push(row);
    else issues.push(issue(field, `This ${row.type} block can only be removed by a person, in the browser.`));
  }

  const addedBlocks: NewBlock[] = [];
  for (const [index, { after, type, data }] of newBlocks.entries()) {
    const field = `newBlocks.${index}`;
    checkAfter(after, field);
    const checked = checkBlockData(type, {}, data, `${field}.data`, known);
    if (!checked.ok) {
      issues.push(...checked.issues);
      continue;
    }
    // After an answer that got lost, the same request is often sent again. What
    // counts is the page after this change: a text may move into a new block.
    const isThere = page.blocks.some((row) => {
      const block = !removeBlocks.includes(row.id) && editableBlock(row);
      const update = blockUpdates.find((change) => change.row === row && Object.keys(change.data).length > 0);
      return block && block.type === type && sameData(update?.data ?? block.data, checked.data);
    });
    if (isThere) notes.push({ field, message: "The page already has exactly this block, so it is not added a second time." });
    else addedBlocks.push({ type, data: checked.data, after, field });
  }

  // Cards --------------------------------------------------------------------
  const cardRows = new Map(page.blocks.flatMap((block) => block.features.map((card) => [card.id, card] as const)));
  const findCard = (id: string, field: string) => {
    const row = cardRows.get(id);
    if (!row) issues.push(issue(field, "This page has no card with that id."));
    return row;
  };
  const checkCardAfter = (after: After, gridId: string, field: string, self?: string) => {
    if (after === self && after) issues.push(issue(`${field}.after`, "A card cannot stand behind itself."));
    else if (after && cardRows.get(after)?.blockId !== gridId) issues.push(issue(`${field}.after`, OTHER_GRID));
  };

  const cardUpdates: CardUpdate[] = [];
  for (const [index, { id, after, ...sent }] of cards.entries()) {
    const field = `cards.${index}`;
    const row = findCard(id, `${field}.id`);
    if (!row) continue;
    checkCardAfter(after, row.blockId, field, id);
    const fields = Object.fromEntries(
      Object.entries(sent).filter(([name, value]) => value !== undefined && value !== row[name as keyof CardFields]),
    ) as Partial<CardFields>;
    cardUpdates.push({ row, fields, after, field });
  }

  const cardRemovals = removeCards.flatMap((id, index) => findCard(id, `removeCards.${index}`) ?? []);

  const addedCards: NewCard[] = [];
  for (const [index, { blockId, after, ...sent }] of newCards.entries()) {
    const field = `newCards.${index}`;
    const grid = rows.get(blockId);
    if (grid?.type !== "featureGrid") {
      issues.push(issue(`${field}.blockId`, "This page has no card grid (a featureGrid block) with that id."));
      continue;
    }
    checkCardAfter(after, blockId, field);
    const fields: CardFields = { eyebrow: "", icon: "help", href: null, ...sent };
    const isThere = grid.features.some((row) => {
      const card = { ...row, ...cardUpdates.find((update) => update.row === row)?.fields };
      return !removeCards.includes(row.id) && Object.entries(fields).every(([name, value]) => card[name as keyof CardFields] === value);
    });
    if (isThere) notes.push({ field, message: "The grid already has exactly this card, so it is not added a second time." });
    else addedCards.push({ grid, fields, after, field });
  }

  // The page as it would be ---------------------------------------------------
  const nextBlocks = blocksAfter(page, { blockUpdates, addedBlocks, blockRemovals });
  // A page that has grown beyond a limit in the browser can still be corrected
  // and cut down here: the limits only stop a request that makes it bigger.
  if (nextBlocks.length > WIKI_LIMITS.blocksPerPage && nextBlocks.length > page.blocks.length) {
    issues.push(issue("newBlocks", `A wiki page can hold at most ${WIKI_LIMITS.blocksPerPage} blocks.`));
  }
  if (nextBlocks.length === 0) {
    issues.push(issue("removeBlocks", "A page keeps at least one block. To take the whole page off the site, send `published: false`."));
  }
  for (const grid of new Set(addedCards.map((card) => card.grid))) {
    const added = addedCards.filter((card) => card.grid === grid).length;
    const removed = cardRemovals.filter((card) => card.blockId === grid.id).length;
    if (added > removed && grid.features.length + added - removed > WIKI_LIMITS.cardsPerGrid) {
      issues.push(issue("newCards", `A card grid can hold at most ${WIKI_LIMITS.cardsPerGrid} cards.`));
    }
  }
  const allCards = [...cardRows.values()];
  const nextCards = [
    ...allCards.filter((row) => !cardRemovals.includes(row)).map((row) => ({ ...row, ...cardUpdates.find((change) => change.row === row)?.fields })),
    ...addedCards.map(({ fields }) => fields),
  ];
  const nextSize = size(nextBlocks, nextCards);
  if (nextSize > WIKI_LIMITS.charactersPerPage && nextSize > size(page.blocks.map((row) => ({ data: storedBlockData(row) })), allCards)) {
    issues.push(issue("(root)", PAGE_TOO_LONG));
  }
  if (issues.length === 0 && blocks.length + newBlocks.length + cards.length + newCards.length > 0) {
    const drawing = checkDrawing([...page.blocks.map(storedBlockData), ...allCards], [...nextBlocks.map(({ data }) => data), ...nextCards]);
    issues.push(...drawing.issues);
    notes.push(...drawing.warnings);
  }

  return { issues, notes, pageFields, blockUpdates, blockRemovals, addedBlocks, cardUpdates, cardRemovals, addedCards, nextBlocks };
}

type UpdatePlan = ReturnType<typeof planUpdate>;

type PlacedBlock = { id?: string; type: string; data: BlockData | null };

/** The blocks in the sequence they will have. The same steps as in applyPlan(), on a list. */
function blocksAfter(page: WikiPageRow, plan: Pick<UpdatePlan, "blockUpdates" | "addedBlocks" | "blockRemovals">): PlacedBlock[] {
  const list: PlacedBlock[] = page.blocks.map((row) => ({ id: row.id, type: row.type, data: storedBlockData(row) }));
  const place = (block: PlacedBlock, behind: PlacedBlock | null | undefined) => {
    if (behind === undefined) return;
    list.splice(list.indexOf(block), 1);
    list.splice(behind ? list.indexOf(behind) + 1 : 0, 0, block);
  };
  const blockOf = (id: After) => (id ? list.find((block) => block.id === id) : (id as null | undefined));

  for (const { row, data, after } of plan.blockUpdates) {
    const block = list.find(({ id }) => id === row.id);
    if (!block) continue;
    if (Object.keys(data).length > 0) block.data = data;
    place(block, blockOf(after));
  }
  const lastBehind = new Map<After, PlacedBlock>();
  for (const { type, data, after } of plan.addedBlocks) {
    const block: PlacedBlock = { type, data };
    list.push(block);
    if (after === undefined) continue;
    place(block, lastBehind.get(after) ?? blockOf(after));
    lastBehind.set(after, block);
  }
  return list.filter(({ id }) => !plan.blockRemovals.some((row) => row.id === id));
}

/** `before` and `after` hold the headings that links can lead to, without and with this change. */
async function planWarnings(tx: TxClient, page: WikiPageRow, plan: UpdatePlan, before: LinkTargets, after: LinkTargets): Promise<WikiWarning[]> {
  const [contextBefore, contextAfter] = [before, after].map((targets) => ({ slug: page.slug, targets }));
  const added = (field: string, old: unknown, next: unknown) => newWarnings(textWarnings(field, old, contextBefore), textWarnings(field, next, contextAfter));
  const changedIds = new Set([
    ...plan.blockUpdates.flatMap(({ row, data }) => (Object.keys(data).length > 0 ? row.id : [])),
    ...[...plan.cardUpdates.map(({ row }) => row), ...plan.cardRemovals].map(({ id }) => id),
  ]);
  const nextTitle = plan.pageFields.title ?? page.title;
  const warnings = [
    ...plan.notes,
    ...plan.blockUpdates.flatMap(({ before, data, field }) => added(`${field}.data`, before, data)),
    // A text that stays as it is can still link to a heading that goes.
    ...plan.nextBlocks.flatMap(({ id, type, data }) => (id && !changedIds.has(id) ? added(`${type} ${id}`, data, data) : [])),
    ...page.blocks
      .flatMap(({ features }) => features)
      .filter(({ id }) => !changedIds.has(id))
      .flatMap(({ id, eyebrow, title, description, href }) => {
        const card = { eyebrow, title, description, href };
        return added(`card ${id}`, card, card);
      }),
    ...plan.addedBlocks.flatMap(({ data, field }) => textWarnings(`${field}.data`, data, contextAfter)),
    ...plan.cardUpdates.flatMap(({ row, fields, field }) => added(field, row, fields)),
    ...plan.addedCards.flatMap(({ fields, field }) => textWarnings(field, fields, contextAfter)),
    ...newWarnings(
      layoutWarnings(page.title, page.blocks.map((row) => ({ type: row.type, data: storedBlockData(row) }))),
      layoutWarnings(nextTitle, plan.nextBlocks),
    ),
  ];

  const hides = plan.pageFields.published === false;
  const headingsLeft = after.get(page.slug)?.sections;
  const lost = new Set([...(before.get(page.slug)?.sections ?? [])].filter((id) => !headingsLeft?.has(id)));
  if (!hides && lost.size === 0) return warnings;

  const others = (await loadWikiPages(tx)).flatMap(({ id, slug, published, blocks }) => {
    const links = blocks.flatMap(textsOfBlock).flatMap((text) => linkTargetsIn(text, slug)).filter((target) => target.slug === page.slug);
    return id === page.id || links.length === 0 ? [] : [{ slug, published, sections: new Set(links.flatMap(({ section }) => section ?? [])) }];
  });
  const linking = others.filter(({ published }) => published).map(({ slug }) => slug);
  if (hides && linking.length > 0) {
    warnings.push({ field: "published", message: `These pages still link here and should be changed too: ${linking.join(", ")}.` });
  }
  const broken = others.flatMap(({ slug, sections }) => [...sections].filter((id) => lost.has(id)).map((id) => `${slug} (#${id})`));
  if (broken.length > 0) {
    warnings.push({ field: "blocks", message: `These pages link to a heading that is renamed or removed here, and should be changed too: ${broken.join(", ")}.` });
  }
  return warnings;
}

// ---------------------------------------------------------------------------
// Changing a page: doing it
// ---------------------------------------------------------------------------

const changedKeys = (before: object, after: object) =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => JSON.stringify((before as BlockData)[key]) !== JSON.stringify((after as BlockData)[key]),
  );

/** A field as lines of text: one for each row of a list. */
function asLines(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  return (Array.isArray(value) ? value : [value]).map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join("\n");
}

/** What somebody who has to agree wants to see of a change. */
const diffOf = (before: object, after: object, fields: string[]) =>
  Object.fromEntries(fields.map((name) => [name, changedLines(asLines((before as BlockData)[name]), asLines((after as BlockData)[name]))]));

export async function updateWikiPage(tx: TxClient, id: string, body: WikiPageUpdate, key: WikiKeyIdentity): Promise<WikiWriteOutcome> {
  const refused = await refusedNow(tx, key);
  if (refused) return refused;
  const page = await loadWikiPage(tx, id);
  if (!page) return { kind: "missing" };
  if (wikiPageRevision(page) !== body.baseRevision) return { kind: "stale" };

  const plan = planUpdate(page, body);
  if (plan.issues.length > 0) return { kind: "invalid", issues: plan.issues };

  const actorEmail = wikiKeyActor(key);
  const planned =
    (Object.keys(plan.pageFields).length > 0 ? 1 : 0) +
    [plan.blockUpdates, plan.blockRemovals, plan.addedBlocks, plan.cardUpdates, plan.cardRemovals, plan.addedCards].flat().length;
  if (await exceedsDailyLimit(tx, actorEmail, planned)) return { kind: "daily-limit" };

  const before = await loadLinkTargets(tx);
  const targets = new Map(before).set(page.slug, { published: plan.pageFields.published ?? page.published, sections: sectionsOf(plan.nextBlocks) });
  const warnings = await planWarnings(tx, page, plan, before, targets);
  const changes = await applyPlan(tx, page, plan, actorEmail, body.dryRun ?? false);
  return { kind: "done", page: body.dryRun ? null : await reload(tx, id), targets, changes, warnings };
}

/**
 * Carries the plan out step by step, each with an entry that says exactly
 * where things stood before and after it. Undoing the entries in reverse then
 * walks the same way back. All of them share one id, by which the history
 * shows and undoes them as the single change they are.
 */
async function applyPlan(tx: TxClient, page: WikiPageRow, plan: UpdatePlan, actorEmail: string, dryRun: boolean): Promise<WikiChange[]> {
  const changes: WikiChange[] = [];
  const changeId = randomUUID();
  const entry = { actorEmail, changeId };
  const blockList: OrderedList = { table: "block", parentId: page.id };
  const cardList = (grid: string): OrderedList => ({ table: "feature", parentId: grid });

  const place = async (list: OrderedList, id: string, after: After) => {
    if (after === undefined) return;
    await moveBehind(tx, list, id, after === null ? [] : [after]);
  };
  /** Does the same on a list of rows, for a dry run, and says whether the row stood somewhere else before. */
  const wouldMove = (rows: { id: string }[], row: { id: string }, after: After) => {
    if (after === undefined) return false;
    const from = rows.findIndex(({ id }) => id === row.id);
    const [moved] = rows.splice(from, 1);
    const to = rows.findIndex(({ id }) => id === after) + 1;
    rows.splice(to, 0, moved);
    return from !== to;
  };
  const recordUpdate = async (entityType: AuditEntityType, id: string, before: object, after: object) => {
    await recordAuditLog(tx, { ...entry, entityType, entityId: id, action: "update", before, after });
  };

  const pageFields = Object.keys(plan.pageFields);
  if (pageFields.length > 0) {
    const diff = dryRun ? { diff: diffOf(page, plan.pageFields, pageFields) } : {};
    changes.push({ what: "page", id: page.id, action: "changed", fields: pageFields, ...diff });
    if (!dryRun) {
      const updated = await tx.page.update({ where: { id: page.id }, data: { ...plan.pageFields, updatedBy: actorEmail } });
      await recordUpdate("Page", page.id, pageSnapshot(page), pageSnapshot(updated));
    }
  }

  const blocks = [...page.blocks];
  for (const { row, before, data, after } of plan.blockUpdates) {
    const fields = changedKeys(before, data);
    if (dryRun) {
      const diff = diffOf(before, data, fields);
      if (wouldMove(blocks, row, after)) fields.push("place");
      if (fields.length > 0) changes.push({ what: "block", id: row.id, type: row.type, action: "changed", fields, diff });
      continue;
    }
    const current = await tx.block.findUniqueOrThrow({ where: { id: row.id } });
    await place(blockList, row.id, after);
    const updated = await tx.block.update({
      where: { id: row.id },
      data: fields.length > 0 ? { data: JSON.stringify(data), updatedBy: actorEmail } : {},
    });
    if (updated.order !== current.order) fields.push("place");
    if (fields.length === 0) continue;
    await recordUpdate("Block", row.id, blockSnapshot(current), blockSnapshot(updated));
    changes.push({ what: "block", id: row.id, type: row.type, action: "changed", fields });
  }

  const cards = new Map(page.blocks.map(({ id, features }) => [id, [...features]]));
  for (const { row, fields, after } of plan.cardUpdates) {
    const names = Object.keys(fields);
    if (dryRun) {
      const diff = diffOf(row, fields, names);
      if (wouldMove(cards.get(row.blockId) ?? [], row, after)) names.push("place");
      if (names.length > 0) changes.push({ what: "card", id: row.id, title: fields.title ?? row.title, action: "changed", fields: names, diff });
      continue;
    }
    const current = await tx.feature.findUniqueOrThrow({ where: { id: row.id } });
    await place(cardList(row.blockId), row.id, after);
    const updated = await tx.feature.update({ where: { id: row.id }, data: fields });
    if (updated.order !== current.order) names.push("place");
    if (names.length === 0) continue;
    await recordUpdate("Feature", row.id, featureSnapshot(current), featureSnapshot(updated));
    changes.push({ what: "card", id: row.id, title: updated.title, action: "changed", fields: names });
  }

  // Added before anything is removed, so that a new item can take the place of
  // one that goes. Several behind the same item keep the sequence they came in.
  const lastBehind = new Map<string, string>();
  const placeNew = async (list: OrderedList, id: string, after: After) => {
    if (after === undefined) return;
    const spot = `${list.parentId} ${after}`;
    await place(list, id, lastBehind.get(spot) ?? after);
    lastBehind.set(spot, id);
  };

  for (const { type, data, after } of plan.addedBlocks) {
    if (dryRun) {
      changes.push({ what: "block", id: null, type, action: "added" });
      continue;
    }
    const { id } = await tx.block.create({
      data: { pageId: page.id, type, order: await nextPlace(tx, blockList), data: JSON.stringify(data), updatedBy: actorEmail },
    });
    await placeNew(blockList, id, after);
    const created = await tx.block.findUniqueOrThrow({ where: { id } });
    await recordAuditLog(tx, { ...entry, entityType: "Block", entityId: id, action: "create", before: null, after: blockSnapshot(created) });
    changes.push({ what: "block", id, type, action: "added" });
  }
  for (const { grid, fields, after } of plan.addedCards) {
    if (dryRun) {
      changes.push({ what: "card", id: null, title: fields.title, action: "added" });
      continue;
    }
    const list = cardList(grid.id);
    const { id } = await tx.feature.create({ data: { ...fields, blockId: grid.id, order: await nextPlace(tx, list) } });
    await placeNew(list, id, after);
    const created = await tx.feature.findUniqueOrThrow({ where: { id } });
    await recordAuditLog(tx, { ...entry, entityType: "Feature", entityId: id, action: "create", before: null, after: featureSnapshot(created) });
    changes.push({ what: "card", id, title: fields.title, action: "added" });
  }

  for (const { id, title } of plan.cardRemovals) {
    if (!dryRun) await removeWithHistory(tx, "Feature", id, { actorEmail }, changeId);
    changes.push({ what: "card", id, title, action: "removed" });
  }
  for (const { id, type } of plan.blockRemovals) {
    if (!dryRun) await removeWithHistory(tx, "Block", id, { actorEmail }, changeId);
    changes.push({ what: "block", id, type, action: "removed" });
  }
  return changes;
}
