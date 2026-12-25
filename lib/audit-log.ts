import type {
  Block,
  BlockDefinition,
  BlockFieldDefinition,
  ContentBlock,
  CustomTheme,
  Feature,
  NavItem,
  Page,
  Post,
  Prisma,
  ResourcePack,
  Rule,
  RuleSection,
  SiteSettings,
  Tag,
  UploadedImage,
  User,
  WikiKey,
} from "@/app/generated/prisma/client";
import { type AuditEntityType } from "@/lib/audit-entity-types";
import { inOrder } from "@/lib/ordering";
import { CUSTOM_THEME_TOKEN_FIELDS, type CustomThemeTokenField } from "@/lib/themes";
import { parseHeaderContent } from "@/lib/validation/pages";

export { AUDIT_ENTITY_TYPES } from "@/lib/audit-entity-types";
export type { AuditEntityType } from "@/lib/audit-entity-types";

/**
 * The site's change history: what an entry looks like and how it is written.
 * Every mutation route calls `recordAuditLog` inside its own `$transaction`,
 * with snapshots made by the functions below. Deleting something with
 * everything in it is in lib/audit-entities.ts, taking a change back in
 * lib/audit-undo.ts.
 */

export type AuditAction = "create" | "update" | "delete";

export type TxClient = Prisma.TransactionClient;

export type AuditLogEntryRow = {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  before: string | null;
  after: string | null;
  actorEmail: string | null;
  changeId: string | null;
  createdAt: Date;
};

// ---------------------------------------------------------------------------
// Writing entries
// ---------------------------------------------------------------------------

/**
 * Records one audit entry, unless nothing is different afterwards. Always call
 * this inside the same `$transaction` as the mutation it describes -- pass
 * `tx`, never the bare `prisma` client, so a failed mutation can never leave an
 * orphan entry (or vice versa).
 */
export async function recordAuditLog(
  tx: TxClient,
  entry: {
    entityType: AuditEntityType;
    entityId: string;
    action: AuditAction;
    before: unknown;
    after: unknown;
    actorEmail: string | null | undefined;
    /** Only for a request that changes several rows: the same id for all its entries. */
    changeId?: string | null;
  },
) {
  const before = entry.before == null ? null : JSON.stringify(entry.before);
  const after = entry.after == null ? null : JSON.stringify(entry.after);
  if (before === after) return;
  await tx.auditLogEntry.create({
    data: {
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      before,
      after,
      actorEmail: entry.actorEmail ?? null,
      changeId: entry.changeId ?? null,
    },
  });
}

// ---------------------------------------------------------------------------
// Snapshot helpers -- the ONLY place each entity's before/after shape is
// decided. Route instrumentation always snapshots through these, never by
// hand, so (a) Block's JSON-string `data` is consistently pre-parsed into
// the snapshot (readable diffs, and undo doesn't need to double-decode), and
// (b) User's `passwordHash` can never leak into a snapshot by a route author
// forgetting to omit it.
// ---------------------------------------------------------------------------

export function pageSnapshot(row: Page) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    metaDescription: row.metaDescription,
    published: row.published,
    protected: row.protected,
    theme: row.theme,
    customThemeId: row.customThemeId,
    headerContent: parseHeaderContent(row.headerContent),
    redirectUrl: row.redirectUrl,
  };
}

/** A block with unreadable data must still be removable, and its removal recorded. */
function parsedOrRaw(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return json;
  }
}

export function blockSnapshot(row: Block) {
  return {
    id: row.id,
    pageId: row.pageId,
    order: row.order,
    type: row.type,
    data: parsedOrRaw(row.data),
    // Null for every built-in block type; set for `type: "custom"`. Without it
    // a restored custom block would no longer know what kind of block it is.
    blockDefinitionId: row.blockDefinitionId,
  };
}

export function blockDefinitionSnapshot(row: BlockDefinition & { fields: BlockFieldDefinition[] }) {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    layout: row.layout,
    renderMode: row.renderMode,
    htmlTemplate: row.htmlTemplate,
    remapThemeColors: row.remapThemeColors,
    fields: [...row.fields]
      .sort((a, b) => a.order - b.order)
      .map((field) => ({
        key: field.key,
        label: field.label,
        fieldType: field.fieldType,
        order: field.order,
        required: field.required,
        helpText: field.helpText,
        config: JSON.parse(field.config) as unknown,
      })),
  };
}

export function featureSnapshot(row: Feature) {
  return {
    id: row.id,
    blockId: row.blockId,
    order: row.order,
    eyebrow: row.eyebrow,
    title: row.title,
    description: row.description,
    icon: row.icon,
    accent: row.accent,
    href: row.href,
  };
}

export function ruleSnapshot(row: Rule) {
  return { id: row.id, sectionId: row.sectionId, order: row.order, title: row.title, description: row.description };
}

export function ruleSectionSnapshot(row: RuleSection) {
  return { id: row.id, blockId: row.blockId, order: row.order, title: row.title, description: row.description };
}

export function postSnapshot(row: Post & { tags: Pick<Tag, "id">[] }) {
  return {
    id: row.id,
    blockId: row.blockId,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    publishedAt: row.publishedAt.toISOString(),
    author: row.author,
    tagIds: row.tags.map((tag) => tag.id).sort(),
  };
}

/** `id` is the row's key, so that it can be addressed like every other entity. */
export function contentBlockSnapshot(row: Pick<ContentBlock, "key" | "value">) {
  return { id: row.key, value: row.value };
}

/** Never includes `keyHash`, for the same reason `userSnapshot` leaves out
 * the password hash: no copy of a credential outside its own table. */
export function wikiKeySnapshot(row: Pick<WikiKey, "id" | "name" | "createdBy">) {
  return { id: row.id, name: row.name, createdBy: row.createdBy };
}

export function navItemSnapshot(row: NavItem) {
  return {
    id: row.id,
    label: row.label,
    href: row.href,
    pageId: row.pageId,
    order: row.order,
    parentId: row.parentId,
  };
}

export function customThemeSnapshot(row: CustomTheme) {
  const tokens = Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [field, row[field]])) as Record<
    CustomThemeTokenField,
    string
  >;
  return { id: row.id, name: row.name, showInPicker: row.showInPicker, ...tokens };
}

/** NEVER includes `passwordHash`. This is the only function in the codebase
 * that may turn a `User` row into history; never spread a raw row. */
/** Added to the later state of an account whose password was changed: that it
 * happened belongs in the history, the password or its hash never does. */
export const PASSWORD_CHANGED = { password: "changed" } as const;

export function userSnapshot(row: Pick<User, "id" | "email" | "name" | "role">) {
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

export function resourcePackSnapshot(row: ResourcePack) {
  return {
    id: row.id,
    filename: row.filename,
    size: row.size,
    sha1: row.sha1,
    uuid: row.uuid,
    active: row.active,
    uploadedBy: row.uploadedBy,
  };
}

export function uploadedImageSnapshot(row: UploadedImage) {
  return { id: row.id, sha1: row.sha1, ext: row.ext, mime: row.mime, size: row.size, uploadedBy: row.uploadedBy };
}

export function tagSnapshot(row: Pick<Tag, "id" | "name" | "color">) {
  return { id: row.id, name: row.name, color: row.color };
}

export function siteSettingsSnapshot(row: SiteSettings) {
  return {
    id: row.id,
    faviconImageId: row.faviconImageId,
    embedImageId: row.embedImageId,
    embedTitle: row.embedTitle,
    embedDescription: row.embedDescription,
    pageTitleSuffix: row.pageTitleSuffix,
    editingEnabled: row.editingEnabled,
    wikiHouseRules: row.wikiHouseRules,
  };
}

// ---------------------------------------------------------------------------
// Snapshots of something together with all it contains. Deleting a page, a
// block, a rule section or a menu entry takes the rows below it along, so the
// entry for a deletion has to hold them too: it is all that is left of them.
// ---------------------------------------------------------------------------

export const blockContentInclude = {
  features: true,
  ruleSections: { include: { rules: true } },
  posts: { include: { tags: { select: { id: true } } } },
} as const satisfies Prisma.BlockInclude;

type BlockWithContent = Prisma.BlockGetPayload<{ include: typeof blockContentInclude }>;

/** Lists that are empty are left out, which keeps ordinary entries readable. */
function nonEmpty<Key extends string, Item>(key: Key, items: Item[]): { [K in Key]?: Item[] } {
  return items.length > 0 ? ({ [key]: items } as { [K in Key]?: Item[] }) : {};
}

export function ruleSectionWithRulesSnapshot(row: RuleSection & { rules: Rule[] }) {
  return { ...ruleSectionSnapshot(row), ...nonEmpty("rules", row.rules.map(ruleSnapshot)) };
}

export function blockWithContentSnapshot(row: BlockWithContent) {
  return {
    ...blockSnapshot(row),
    ...nonEmpty("features", row.features.map(featureSnapshot)),
    ...nonEmpty("ruleSections", row.ruleSections.map(ruleSectionWithRulesSnapshot)),
    ...nonEmpty("posts", row.posts.map(postSnapshot)),
  };
}

export function navItemWithChildrenSnapshot(row: NavItem & { children: NavItem[] }) {
  return { ...navItemSnapshot(row), ...nonEmpty("children", row.children.map(navItemSnapshot)) };
}

export function customThemeWithPagesSnapshot(row: CustomTheme & { pages: Pick<Page, "id">[] }) {
  return { ...customThemeSnapshot(row), ...nonEmpty("pageIds", row.pages.map((page) => page.id).sort()) };
}

export const pageContentInclude = {
  blocks: { include: blockContentInclude, orderBy: inOrder },
  navItems: { include: { children: true }, orderBy: inOrder },
} satisfies Prisma.PageInclude;

export function pageWithContentSnapshot(row: Prisma.PageGetPayload<{ include: typeof pageContentInclude }>) {
  return {
    ...pageSnapshot(row),
    ...nonEmpty("blocks", row.blocks.map(blockWithContentSnapshot)),
    // An entry below another one of this page is already among that one's children.
    ...nonEmpty(
      "navItems",
      row.navItems
        .filter((item) => !row.navItems.some((other) => other.id === item.parentId))
        .map(navItemWithChildrenSnapshot),
    ),
  };
}

/**
 * The page an entry names itself: that of a block or a menu entry, or the page
 * it is about. Null for everything else, for a menu entry that leads to an
 * address, and for a snapshot that can't be read. Rules, cards and posts name
 * their section or block instead (app/api/audit-log/route.ts finds the page).
 */
export function extractPageId(entry: Pick<AuditLogEntryRow, "entityType" | "before" | "after">): string | null {
  const raw = entry.before ?? entry.after;
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;

  switch (entry.entityType) {
    case "Block":
    case "NavItem": {
      const pageId = (parsed as { pageId?: unknown }).pageId;
      return typeof pageId === "string" ? pageId : null;
    }
    case "Page": {
      const id = (parsed as { id?: unknown }).id;
      return typeof id === "string" ? id : null;
    }
    default:
      return null;
  }
}
