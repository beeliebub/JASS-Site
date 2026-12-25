import { z } from "zod";
import { BLOCK_TYPES, type BlockType } from "@/lib/block-types";
import { DIMENSION_MAX, DIMENSION_MIN, SCALE_MAX, SCALE_MIN } from "@/lib/image-size";
import { PLATE_NAMES } from "@/lib/plates/names";
import { MAX_MARKDOWN } from "@/lib/text-limits";
import { TONES } from "@/lib/themes";
import { hrefSchema, isPictureUrl, PICTURE_HINT } from "@/lib/validation/links";
import { slugSchema } from "@/lib/validation/pages";

/**
 * What the `data` of each block type may hold. It is checked when somebody
 * saves a block and again when a page is shown (lib/block-data.ts). Editors
 * and visitors' pages use this file too, so nothing here may need the database.
 */

/** The color of a block: one of the roles in `lib/themes.ts`, never a color itself, so that it fits every theme. */
const toneSchema = z.enum(TONES);

/** One of the site's drawings, by its name. */
export const plateSchema = z.enum(PLATE_NAMES);

const pageHeaderDataSchema = z.object({
  eyebrow: z.string().max(80).optional(),
  heading: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  tone: toneSchema.optional(),
  plate: plateSchema.optional(),
});

const calloutDataSchema = z.object({
  variant: toneSchema,
  body: z.string().min(1).max(2000),
});

const richTextDataSchema = z.object({
  markdown: z.string().max(MAX_MARKDOWN),
});

const wikiIndexDataSchema = z.object({
  heading: z.string().max(80).optional(),
  prefix: slugSchema.nullable().optional(),
});

const infoboxDataSchema = z.object({
  title: z.string().min(1).max(120),
  image: z.string().max(2000).refine(isPictureUrl, PICTURE_HINT).optional(),
  /** Shown where there is no `image`. */
  plate: plateSchema.optional(),
  rows: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        value: z.string().min(1).max(300),
      }),
    )
    .max(20),
});

const wikiArticleDataSchema = z.object({
  markdown: z.string().max(MAX_MARKDOWN),
  showToc: z.boolean().optional(),
});

/** A new block has neither `src` nor `alt`. Once there is a picture, people who can't see it need a description. */
const imageDataSchema = z
  .object({
    src: z.string().max(2000),
    alt: z.string().max(300),
    caption: z.string().max(500).optional(),
    naturalWidth: z.number().int().min(1).max(20000).optional(),
    naturalHeight: z.number().int().min(1).max(20000).optional(),
    /** Not set: its own size, at most as wide as the text. "scale" uses `scale`, a share of that width; "custom" uses
     * `width` and `height` in pixels. Numbers with limits, so that nothing else can get into the picture's style. */
    sizeMode: z.enum(["scale", "custom"]).nullable().optional(),
    scale: z.number().int().min(SCALE_MIN).max(SCALE_MAX).nullable().optional(),
    width: z.number().int().min(DIMENSION_MIN).max(DIMENSION_MAX).nullable().optional(),
    height: z.number().int().min(DIMENSION_MIN).max(DIMENSION_MAX).nullable().optional(),
  })
  .refine((data) => data.src === "" || isPictureUrl(data.src), { path: ["src"], message: PICTURE_HINT })
  .refine((data) => data.src === "" || data.alt.length > 0, {
    path: ["alt"],
    message: "Say in a few words what the picture shows, for people who can't see it.",
  });

/** Signs that lead to other pages. Without a `tone` of its own each sign has the color of the page it leads to. */
const linkGridDataSchema = z.object({
  heading: z.string().min(1).max(80).optional(),
  links: z
    .array(
      z.object({
        href: hrefSchema,
        title: z.string().min(1).max(200),
        description: z.string().min(1).max(500),
        image: z
          .string()
          .max(2000)
          .refine((value) => value === "" || isPictureUrl(value), PICTURE_HINT)
          .optional(),
        /** The point of the picture that stays in view when it is cut to a square, in percent. */
        objectPosition: z
          .object({ x: z.number().int().min(0).max(100), y: z.number().int().min(0).max(100) })
          .nullable()
          .optional(),
      }),
    )
    .max(20),
  tone: toneSchema.optional(),
  plate: plateSchema.optional(),
});

const ctaBannerDataSchema = z.object({
  heading: z.string().min(1).max(200),
  body: z.string().max(1000).optional(),
  buttonLabel: z.string().min(1).max(60),
  buttonHref: hrefSchema,
  tone: toneSchema.optional(),
  plate: plateSchema.optional(),
});

const codeDataSchema = z.object({
  code: z.string().min(1).max(20000),
  language: z.string().max(40).optional(),
  caption: z.string().max(200).optional(),
});

const accordionDataSchema = z.object({
  tone: toneSchema.optional(),
  items: z
    .array(
      z.object({
        question: z.string().min(1).max(200),
        answer: z.string().min(1).max(4000),
      }),
    )
    .max(20),
});

const tableDataSchema = z
  .object({
    caption: z.string().max(200).optional(),
    headers: z.array(z.string().max(80)).max(12),
    rows: z.array(z.array(z.string().max(400))).max(50),
  })
  .refine((data) => data.rows.every((row) => row.length === data.headers.length), {
    path: ["rows"],
    message: "Every row needs as many cells as the table has columns.",
  });

/** Links to places on the same page, chosen by hand. An `anchor` is shown only behind a `#`. */
const tocDataSchema = z.object({
  heading: z.string().max(80).optional(),
  items: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        anchor: z
          .string()
          .min(1)
          .max(80)
          .regex(/^[a-zA-Z0-9-_]+$/, "Use letters, numbers, hyphens and underscores."),
      }),
    )
    .max(30),
});

const serverStatusDataSchema = z.object({
  servers: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        /** "manual" is for games that can't be asked for their status: it shows the `manual…` values. */
        protocol: z.enum(["minecraft-java", "manual"]),
        host: z.string().max(300).nullable().optional(),
        port: z.number().int().min(1).max(65535).nullable().optional(),
        manualOnline: z.boolean().optional(),
        manualPlayers: z.number().int().min(0).max(100000).optional(),
        manualMaxPlayers: z.number().int().min(0).max(100000).optional(),
      }),
    )
    .max(5),
});

const heroDataSchema = z.object({
  /** Not set: the name and the sentence of the site (lib/content.ts). */
  headingOverride: z.string().max(200).nullable().optional(),
  taglineOverride: z.string().max(300).nullable().optional(),
  /** Not set or empty: the two buttons every new site has. */
  buttons: z
    .array(z.object({ label: z.string().min(1).max(60), href: hrefSchema, tone: toneSchema }))
    .max(4)
    .nullable()
    .optional(),
});

/** The rules, cards and posts of the next three are rows of their own that belong to the block (`blockId`). Here stands
 * only how the block shows them. */
const ruleListDataSchema = z.object({
  /** "steps" for a short way to follow, such as how to join. */
  layout: z.enum(["rules", "steps"]).optional(),
});

const featureGridDataSchema = z.object({
  heading: z.string().max(80).nullable().optional(),
  tone: toneSchema.nullable().optional(),
});

const postListDataSchema = z.object({
  limit: z.number().int().min(1).max(200).nullable().optional(),
});

/** Posts from the whole site, wherever they were written. */
const postDisplayDataSchema = z.object({
  /** Only posts with at least one of these tags. `null` means all posts, an empty list none. */
  tagIds: z.array(z.string()).max(20).nullable(),
  heading: z.string().max(200).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
  limit: z.number().int().min(1).max(200).nullable().optional(),
  plate: plateSchema.optional(),
});

export const blockDataSchemas = {
  hero: heroDataSchema,
  ruleList: ruleListDataSchema,
  featureGrid: featureGridDataSchema,
  postList: postListDataSchema,
  postDisplay: postDisplayDataSchema,
  pageHeader: pageHeaderDataSchema,
  callout: calloutDataSchema,
  linkGrid: linkGridDataSchema,
  richText: richTextDataSchema,
  image: imageDataSchema,
  ctaBanner: ctaBannerDataSchema,
  code: codeDataSchema,
  accordion: accordionDataSchema,
  table: tableDataSchema,
  toc: tocDataSchema,
  serverStatus: serverStatusDataSchema,
  wikiIndex: wikiIndexDataSchema,
  infobox: infoboxDataSchema,
  wikiArticle: wikiArticleDataSchema,
} as const satisfies Record<BlockType, z.ZodTypeAny>;

/** Body of `POST /api/blocks`. What `data` has to look like depends on the
 * type, so the route checks it with `parseBlockData`, or against the
 * definition of a custom type, which it has to read first. */
export const blockCreateSchema = z.object({
  pageId: z.string().min(1),
  type: z.enum([...BLOCK_TYPES, "custom"]),
  blockDefinitionId: z.string().min(1).optional(),
  data: z.unknown(),
  /** The block it goes behind. Without one it becomes the last on the page. */
  behind: z.string().min(1).optional(),
});

/** Body of `PUT /api/blocks/[id]`. What `data` has to look like depends on the
 * type of the stored block, so the route checks it once it has read the row. */
export const blockUpdateSchema = z.object({
  data: z.unknown().refine((data) => data !== undefined, "data is required."),
  /** `revisionOf()` the data this change builds on (lib/revision.ts). */
  basedOn: z.string().max(100).optional(),
});

/** Checks `data` against the shape of a built-in type. A type that doesn't exist is an error like any other. */
export function parseBlockData(type: string, data: unknown) {
  const schema = Object.hasOwn(blockDataSchemas, type) ? blockDataSchemas[type as BlockType] : undefined;
  if (!schema) {
    return { success: false as const, error: new z.ZodError([{ code: "custom", path: ["type"], message: `Unknown block type "${type}".` }]) };
  }
  return schema.safeParse(data);
}
