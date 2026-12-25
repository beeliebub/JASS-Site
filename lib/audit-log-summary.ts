import type { AuditEntityType } from "@/lib/audit-entity-types";
import { THEME_COLOR_NAMES, TONE_NAMES } from "@/lib/theme-color-names";
import { BLOCK_TYPE_INFO, type BlockType } from "@/lib/block-types";
import { formatBytes } from "@/lib/format";
import { formatDay } from "@/lib/format-date";
import { isPlateName, PLATE_INFO } from "@/lib/plates/names";
import { THEMES, type ThemeId, type Tone } from "@/lib/themes";

/**
 * Says in plain words what an entry of the change history is about, from the
 * snapshots stored with it. Free of server-only imports, so the history page
 * can use it in the browser. An unreadable entry must never break the page
 * that lists it: whatever is missing is simply left out.
 */

export type AuditSummaryEntry = {
  entityType: string;
  action: string;
  before: string | null;
  after: string | null;
};

type Snapshot = Record<string, unknown>;

export const ENTITY_LABELS: Record<AuditEntityType, string> = {
  Page: "page",
  Block: "block",
  NavItem: "menu entry",
  CustomTheme: "theme",
  User: "account",
  ResourcePack: "resource pack",
  SiteSettings: "site settings",
  UploadedImage: "picture",
  Tag: "tag",
  BlockDefinition: "own block",
  Feature: "card",
  RuleSection: "rule section",
  Rule: "rule",
  Post: "news post",
  ContentBlock: "home page text",
  WikiKey: "wiki key",
};

const CONTENT_LABELS: Record<string, string> = {
  "server.ip": "server address",
  "hero.name": "name of the server",
  "hero.tagline": "tagline",
};

const FIELD_LABELS: Record<string, string> = {
  ...THEME_COLOR_NAMES,
  layout: "Look",
  renderMode: "Made with",
  fieldType: "Kind",
  helpText: "Hint",
  config: "Settings",
  metaDescription: "Description for search results",
  slug: "Address",
  published: "Visible to visitors",
  order: "Position",
  data: "Content",
  href: "Link",
  eyebrow: "Category",
  headerContent: "Extra text in the header",
  redirectUrl: "Forwards to",
  customThemeId: "Own theme",
  editingEnabled: "Editing is open",
  pageTitleSuffix: "Text after the dash",
  embedTitle: "Title of the front page",
  embedDescription: "Description of the site",
  embedImageId: "Picture for shared links",
  faviconImageId: "Tab icon",
  wikiHouseRules: "House rules for the wiki",
  tagIds: "Tags",
  pageId: "Page",
  pageIds: "Used by",
  parentId: "In the menu under",
  password: "Password",
  email: "E-mail",
  type: "Kind",
  body: "Text",
  markdown: "Text",
  excerpt: "Summary",
  publishedAt: "Date",
  variant: "Color",
  tone: "Color",
  showToc: "Table of contents",
  src: "Picture",
  image: "Picture",
  alt: "Description of the picture",
  headers: "Columns",
  features: "Cards",
  ruleSections: "Rule sections",
  posts: "News posts",
  navItems: "Menu entries",
  children: "Menu entries below it",
  showInPicker: "Visitors can choose it",
  sha1: "Fingerprint",
  uuid: "Id of the pack",
  mime: "Kind of file",
  htmlTemplate: "HTML",
  remapThemeColors: "Colors follow the theme",
  plate: "Drawing",
  icon: "Drawing",
  buttonLabel: "Text of the button",
  buttonHref: "Button leads to",
  headingOverride: "Heading of this page only",
  taglineOverride: "Tagline of this page only",
  limit: "How many are shown",
  prefix: "Pages below",
  anchor: "Jumps to",
  sizeMode: "Size",
  objectPosition: "Part of the picture that is shown",
  protocol: "State",
  host: "Address",
  manualOnline: "Online",
  manualPlayers: "Players",
  manualMaxPlayers: "Places",
};

/** Fields that hold only the id of something else, and what that is. The history doesn't know its name. */
const REFERENCES: Record<string, string> = {
  pageId: "page",
  pageIds: "page",
  parentId: "menu entry",
  customThemeId: "theme",
  embedImageId: "picture",
  faviconImageId: "picture",
  tagIds: "tag",
};

export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const drawing = (name: string) => (isPlateName(name) ? PLATE_INFO[name].label : undefined);

const color = (tone: string): string | undefined => TONE_NAMES[tone as Tone];

/** Values that are stored as something else than people call them. */
const FIELD_VALUES: Record<string, (value: string) => string | undefined> = {
  type: (type) => (type === "custom" ? "Own block" : BLOCK_TYPE_INFO[type as BlockType]?.label),
  theme: (id) => THEMES[id as ThemeId]?.label,
  role: (role) => capitalized(role.toLowerCase()),
  publishedAt: (moment) => (Number.isNaN(Date.parse(moment)) ? undefined : formatDay(new Date(moment))),
  size: (bytes) => formatBytes(Number(bytes)),
  plate: drawing,
  icon: drawing,
  tone: color,
  variant: color,
  layout: capitalized,
  protocol: (kind) => (kind === "manual" ? "Set by hand" : "The site asks the server"),
  // People count from one.
  order: (index) => String(Number(index) + 1),
};

/**
 * Stands before the name of every field of an own block. An admin has chosen
 * those names: a "size" or an "order" there has nothing to do with the tables above.
 */
const OWN = "own:";

function snapshotOf(json: string | null): Snapshot | null {
  try {
    const value: unknown = json === null ? null : JSON.parse(json);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Snapshot) : null;
  } catch {
    return null;
  }
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The name somebody would call it by, or "" if it has none. */
function nameOf(entityType: string, snapshot: Snapshot): string {
  switch (entityType) {
    case "Block": {
      const data = typeof snapshot.data === "object" && snapshot.data !== null ? (snapshot.data as Snapshot) : {};
      return [shown("type", snapshot.type), text(data.heading) || text(data.title) || text(data.label)].filter(Boolean).join(": ");
    }
    case "ContentBlock":
      return CONTENT_LABELS[text(snapshot.id)] ?? text(snapshot.id);
    case "User":
      return text(snapshot.name) || text(snapshot.email);
    case "UploadedImage":
      return ""; // its file is called after a fingerprint, which says nothing to anybody
    default:
      return text(snapshot.title) || text(snapshot.name) || text(snapshot.label) || text(snapshot.filename) || text(snapshot.slug);
  }
}

export const entityLabel = (entityType: string) => ENTITY_LABELS[entityType as AuditEntityType] ?? entityType;

const VERBS: Record<string, string> = { create: "Added", update: "Changed", delete: "Deleted" };

/** What an entry is about, such as: card “Land claims”. */
export function describeSubject(entry: AuditSummaryEntry): string {
  const snapshot = snapshotOf(entry.after) ?? snapshotOf(entry.before);
  // It has the title of the page it leads to, which hasn't come or gone.
  if (entry.entityType === "Page" && entry.action !== "update" && snapshot?.redirectUrl) return `forwarding from /${text(snapshot.slug)}`;
  const name = snapshot && entry.entityType !== "SiteSettings" ? nameOf(entry.entityType, snapshot) : "";
  return name ? `${entityLabel(entry.entityType)} “${name}”` : entityLabel(entry.entityType);
}

/** One line such as: Changed the card “Land claims”. */
export function summarizeAuditEntry(entry: AuditSummaryEntry): string {
  return `${VERBS[entry.action] ?? entry.action} the ${describeSubject(entry)}`;
}

/** Who made a change, from the column that holds an e-mail address for a person and `wiki-key:<name>` for a key. */
export function describeActor(actorEmail: string | null): string {
  if (actorEmail === null) return "The site itself";
  const key = /^wiki-key:(.+)$/.exec(actorEmail)?.[1];
  return key ? `Wiki assistant “${key}”` : actorEmail;
}

export type FieldChange = { field: string; label: string; before: string; after: string };

function labelOf(field: string): string {
  const words = field.replace(OWN, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return FIELD_LABELS[field] ?? capitalized(words);
}

function shown(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return outline(value, field.startsWith(OWN) ? OWN : "");
  return FIELD_VALUES[field]?.(String(value)) ?? String(value);
}

/** What is inside of something, such as the rows of a table or the blocks of a deleted page: a line for every field. */
function outline(value: object, prefix: string): string {
  if (Array.isArray(value)) {
    const separator = value.every((item) => typeof item !== "object") ? " | " : value.every(Array.isArray) ? "\n" : "\n\n";
    return value.map((item) => shown(prefix, item)).join(separator);
  }
  return [...fieldsOf(value as Snapshot, prefix)]
    .map(([field, inner]) => [labelOf(field), REFERENCES[field] ? "" : shown(field, inner)])
    .filter(([, inner]) => inner !== "")
    .map(([label, inner]) => (inner.includes("\n") ? `${label}:\n${inner}` : `${label}: ${inner}`))
    .join("\n");
}

/** "a page", then "another page"; "2 tags", then "3 tags" or "2 other tags". */
function reference(noun: string, value: unknown, earlier?: unknown): string {
  // A block that shows news has null instead of a list when it shows them all.
  if (value === null && noun === "tag") return "All news";
  if (Array.isArray(value)) {
    const other = Array.isArray(earlier) && earlier.length === value.length ? "other " : "";
    return value.length === 0 ? "" : `${value.length} ${other}${noun}${value.length === 1 ? "" : "s"}`;
  }
  return value ? `${earlier ? "another" : "a"} ${noun}` : "";
}

/** Found out by the site itself, and of use only to it. */
const TECHNICAL = new Set(["blockDefinitionId", "ext", "naturalWidth", "naturalHeight"]);

// The history needs these to put things back; they say nothing to a reader.
const HOUSEKEEPING = new Set(["id", "key", "blockId", "sectionId", "above", "updatedBy", "createdAt", "updatedAt"]);

function fieldsOf(snapshot: Snapshot | null, prefix = ""): Map<string, unknown> {
  const fields = new Map<string, unknown>();
  for (const [name, value] of Object.entries(snapshot ?? {})) {
    if (prefix) fields.set(prefix + name, value);
    else if (name === "data" && typeof value === "object" && value !== null && !Array.isArray(value)) {
      // What a block says is one level further down.
      const own = snapshot?.type === "custom" ? OWN : "";
      for (const [inner, innerValue] of Object.entries(value)) if (!TECHNICAL.has(own + inner)) fields.set(own + inner, innerValue);
    } else if (!HOUSEKEEPING.has(name) && !TECHNICAL.has(name)) fields.set(name, value);
  }
  return fields;
}

/** The fields an entry changed; for something added or deleted, all that say anything. */
export function changedFields(entry: AuditSummaryEntry): FieldChange[] {
  const [before, after] = [fieldsOf(snapshotOf(entry.before)), fieldsOf(snapshotOf(entry.after))];
  const isUpdate = entry.action === "update";
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter((field) => isUpdate || (field !== "order" && field !== "pageId" && field !== "parentId" && (before.get(field) ?? after.get(field)) !== false))
    .map((field) => {
      const [was, is] = [before.get(field), after.get(field)];
      const noun = REFERENCES[field];
      if (!noun) return { field, label: labelOf(field), before: shown(field, was), after: shown(field, is) };
      const earlier = reference(noun, was);
      return { field, label: labelOf(field), before: earlier, after: JSON.stringify(was) === JSON.stringify(is) ? earlier : reference(noun, is, was) };
    })
    .filter((change) => change.before !== change.after);
}
