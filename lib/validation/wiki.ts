import { z } from "zod";
import { PLATE_NAMES } from "@/lib/plates/names";
import { MAX_MARKDOWN } from "@/lib/text-limits";
import type { BlockType } from "@/lib/block-types";
import { slugSchema } from "@/lib/validation/pages";
import { isHeadingId } from "@/lib/wiki-headings";

/**
 * Request schemas for the wiki entrance (app/api/wiki/**) and its keys.
 *
 * Every object here is strict. The caller is a language model: a misspelled
 * or unsupported field has to come back as an error, because the alternative
 * is a success answer for a change that was never made. For the same reason
 * the messages say what to do, not only what is wrong.
 */

// ---------------------------------------------------------------------------
// Keys and house rules
// ---------------------------------------------------------------------------

/** No "@" on purpose: a key's name ends up next to e-mail addresses in the
 * audit log and must never be able to pass for one (see `wikiKeyActor`). In
 * lower case, so that no two keys can look alike there. */
export const wikiKeyCreateSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Give the key a name.")
    .max(60)
    .regex(/^[a-z0-9][a-z0-9 ._-]*$/, "Use letters, numbers, spaces, dots, dashes and underscores only."),
});

// ---------------------------------------------------------------------------
// What a key may touch
// ---------------------------------------------------------------------------

export const WIKI_ROOT_SLUG = "wiki";

/** The one definition of "this page belongs to the wiki". The slash matters:
 * without it a page called `wiki-staff` would be inside. */
export function isWikiSlug(slug: string): boolean {
  return slug === WIKI_ROOT_SLUG || slug.startsWith(`${WIKI_ROOT_SLUG}/`);
}

/**
 * Block types a key may add, change and remove: the ones that hold nothing
 * but text of their own, so that undoing a removal brings back all of it.
 * The others stay readable but closed, each for a reason: `linkGrid`,
 * `ctaBanner` and `hero` carry unchecked links, `serverStatus` makes this
 * server contact an address of the author's choosing, `custom` fills HTML
 * that an admin wrote, and the list types show rows with editors of their own.
 */
const WIKI_TEXT_BLOCK_TYPES = [
  "pageHeader",
  "wikiArticle",
  "richText",
  "infobox",
  "callout",
  "accordion",
  "table",
  "code",
  "toc",
  "wikiIndex",
] as const satisfies readonly BlockType[];

export type WikiTextBlockType = (typeof WIKI_TEXT_BLOCK_TYPES)[number];

export function isWikiTextBlockType(type: string): type is WikiTextBlockType {
  return (WIKI_TEXT_BLOCK_TYPES as readonly string[]).includes(type);
}

/** Changing the heading of an existing card grid is text work as well. */
export const WIKI_EDITABLE_BLOCK_TYPES = [...WIKI_TEXT_BLOCK_TYPES, "featureGrid"] as const satisfies readonly BlockType[];

export type WikiEditableBlockType = (typeof WIKI_EDITABLE_BLOCK_TYPES)[number];

export function isWikiEditableBlockType(type: string): type is WikiEditableBlockType {
  return (WIKI_EDITABLE_BLOCK_TYPES as readonly string[]).includes(type);
}

export const WIKI_LIMITS = {
  bodyBytes: 256 * 1024,
  changedBlocksPerRequest: 50,
  changedCardsPerRequest: 100,
  newBlocksPerRequest: 20,
  newCardsPerRequest: 20,
  /** All `find` texts of a request together: each is searched for in a whole article. */
  findCharacters: MAX_MARKDOWN,
  blocksPerPage: 60,
  cardsPerGrid: 60,
  /** Links and headings together. They are gone through on every page whenever somebody reads the wiki here. */
  linksPerPage: 1_000,
  /** Blocks and cards of one page together. */
  charactersPerPage: 128 * 1024,
  pages: 200,
  readsPerHour: 600,
  /** What reading the whole wiki at once counts as. */
  fullReadCost: 20,
  writesPerHour: 300,
  historyEntriesPerDay: 500,
} as const;

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

const idSchema = z.string().min(1).max(64);
const titleSchema = z.string().trim().min(1).max(200);
const metaDescriptionSchema = z.string().trim().max(300);

/** Only the envelope. The fields depend on the block's type, so they are
 * checked in lib/wiki-entrance/write.ts once that is known. */
const blockDataSchema = z.record(z.string(), z.unknown());

const blockTypeSchema = z.enum(WIKI_TEXT_BLOCK_TYPES, {
  error: `Blocks that can be added here: ${WIKI_TEXT_BLOCK_TYPES.join(", ")}.`,
});

/** Where an item goes: behind this id, or first (null). Left out, a new one
 * goes last and an existing one stays where it is. */
const afterSchema = idSchema.nullable().optional();

/** "Send at least one …" only where nothing else is wrong. Next to an unknown
 * field, which is no change either, it would point away from the real mistake. */
const nothingToDo = (message: string) => ({ message, when: ({ issues }: { issues: readonly unknown[] }) => issues.length === 0 });

const replacementSchema = z.strictObject({
  find: z.string().min(1).max(WIKI_LIMITS.findCharacters),
  with: z.string().max(MAX_MARKDOWN),
});

/** `/wiki/page`, or `/wiki/page#section` for a heading on it. */
function isWikiHref(href: string): boolean {
  const [path, section, ...rest] = href.split("#");
  const slug = path.slice(1);
  return path.startsWith("/") && isWikiSlug(slug) && slugSchema.safeParse(slug).success && (section === undefined || isHeadingId(section)) && rest.length === 0;
}

export const wikiCardSchema = z.strictObject({
  eyebrow: z.string().trim().max(60),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(600),
  icon: z.enum(PLATE_NAMES, { error: `Drawings to choose from: ${PLATE_NAMES.join(", ")}.` }),
  href: z
    .string()
    .max(200)
    .refine(isWikiHref, { message: 'A card links to a wiki page, "/wiki/land-claims", or to a heading on one, "/wiki/land-claims#trusting-a-friend".' })
    .nullable(),
});

export const wikiPageCreateSchema = z.strictObject({
  dryRun: z.boolean().optional(),
  slug: slugSchema.refine((slug) => slug.startsWith(`${WIKI_ROOT_SLUG}/`), {
    message: `slug must start with "${WIKI_ROOT_SLUG}/".`,
  }),
  title: titleSchema,
  metaDescription: metaDescriptionSchema.nullable().optional(),
  blocks: z.array(z.strictObject({ type: blockTypeSchema, data: blockDataSchema })).min(1).max(WIKI_LIMITS.newBlocksPerRequest),
});

export const wikiPageUpdateSchema = z
  .strictObject({
    baseRevision: z.string().regex(/^[a-f0-9]{64}$/, "Send the `revision` you got when you read the page."),
    dryRun: z.boolean().optional(),
    title: titleSchema.optional(),
    metaDescription: metaDescriptionSchema.nullable().optional(),
    published: z
      .literal(false, { error: "Only `false` is possible here: it takes the page off the site. Publishing is done by a person." })
      .optional(),
    blocks: z
      .array(
        z
          .strictObject({
            id: idSchema,
            data: blockDataSchema.optional(),
            replace: z.array(replacementSchema).min(1).max(50).optional(),
            after: afterSchema,
          })
          .refine(
            (block) => block.data !== undefined || block.replace !== undefined || block.after !== undefined,
            nothingToDo("Send `data`, `replace` or `after` next to the id."),
          ),
      )
      .min(1)
      .max(WIKI_LIMITS.changedBlocksPerRequest)
      .optional(),
    newBlocks: z
      .array(z.strictObject({ after: afterSchema, type: blockTypeSchema, data: blockDataSchema }))
      .min(1)
      .max(WIKI_LIMITS.newBlocksPerRequest)
      .optional(),
    removeBlocks: z.array(idSchema).min(1).max(WIKI_LIMITS.changedBlocksPerRequest).optional(),
    cards: z
      .array(
        wikiCardSchema
          .partial()
          .extend({ id: idSchema, after: afterSchema })
          .refine(
            ({ id: _id, ...fields }) => Object.values(fields).some((value) => value !== undefined),
            nothingToDo("Send at least one field to change next to the id."),
          ),
      )
      .min(1)
      .max(WIKI_LIMITS.changedCardsPerRequest)
      .optional(),
    newCards: z
      .array(wikiCardSchema.partial({ eyebrow: true, icon: true, href: true }).extend({ blockId: idSchema, after: afterSchema }))
      .min(1)
      .max(WIKI_LIMITS.newCardsPerRequest)
      .optional(),
    removeCards: z.array(idSchema).min(1).max(WIKI_LIMITS.changedCardsPerRequest).optional(),
  })
  .refine(
    ({ baseRevision: _baseRevision, dryRun: _dryRun, ...changes }) => Object.values(changes).some((value) => value !== undefined),
    nothingToDo("Send at least one change next to baseRevision."),
  )
  .superRefine((body, ctx) => {
    const findCharacters = (body.blocks ?? []).flatMap((block) => block.replace ?? []).reduce((sum, { find }) => sum + find.length, 0);
    if (findCharacters > WIKI_LIMITS.findCharacters) {
      const message = `All \`find\` texts together may have ${WIKI_LIMITS.findCharacters} characters. Send the whole \`markdown\` as \`data\` instead.`;
      ctx.addIssue({ code: "custom", path: ["blocks"], message });
    }

    // One entry per block and card: two changes to the same one, or a change
    // to something that is also removed, has no single obvious meaning.
    for (const [changed, removed] of [
      ["blocks", "removeBlocks"],
      ["cards", "removeCards"],
    ] as const) {
      const seen = new Set<string>();
      const ids = [
        ...(body[changed] ?? []).map(({ id }, index) => ({ id, path: [changed, index, "id"] })),
        ...(body[removed] ?? []).map((id, index) => ({ id, path: [removed, index] })),
      ];
      for (const { id, path } of ids) {
        if (seen.has(id)) ctx.addIssue({ code: "custom", path, message: "This id is already used in this request." });
        seen.add(id);
      }
    }
  });

export type WikiPageCreate = z.infer<typeof wikiPageCreateSchema>;
export type WikiPageUpdate = z.infer<typeof wikiPageUpdateSchema>;
