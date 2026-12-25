import { z } from "zod";
import { isReservedForRoutes, PAGE_SLUG_MAX_LENGTH, PAGE_SLUG_PATTERN } from "@/lib/page-slug";
import { THEME_IDS } from "@/lib/themes";
import { linkUrlSchema } from "@/lib/validation/links";

/** Addresses that no page of an admin can have: the program or one of the fixed pages answers there. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set(["admin", "login", "account", "api", "home", "rules", "wiki", "features", "news", "resource", "panel", "opengraph-image", "404", "500"]);

export const slugSchema = z
  .string()
  .min(1)
  .max(PAGE_SLUG_MAX_LENGTH)
  .regex(PAGE_SLUG_PATTERN, "Use small letters, numbers and hyphens, in up to three parts with / between them.");

/** Next.js can't forward to an address with a broken %-code, and every visitor of the page would see an error. */
const redirectUrlSchema = linkUrlSchema.refine((value) => {
  try {
    return Boolean(decodeURI(value));
  } catch {
    return false;
  }
}, "This address contains a % that doesn't belong there.");

const statusHeaderContentSchema = z
  .object({
    kind: z.literal("status"),
    label: z.string().trim().min(1).max(80).optional(),
    host: z.string().trim().min(1).max(300).optional(),
    port: z.number().int().min(1).max(65535).optional(),
    useGlobalStatus: z.boolean().optional(),
    /** Not set: "minecraft-java". "manual" shows what an admin has entered and asks no server. */
    protocol: z.enum(["minecraft-java", "manual"]).optional(),
    manualOnline: z.boolean().optional(),
    manualPlayers: z.number().int().min(0).max(100000).optional(),
    manualMaxPlayers: z.number().int().min(0).max(100000).optional(),
  })
  .refine((data) => !(data.protocol === "manual" && data.useGlobalStatus === true), {
    path: ["useGlobalStatus"],
    message: "Choose one: the site's own server, or a status you enter by hand.",
  });

const textHeaderContentSchema = z.object({
  kind: z.literal("text"),
  text: z.string().trim().min(1).max(200),
});

/** What stands in the header of a page beside the menu. */
const headerContentSchema = z.discriminatedUnion("kind", [
  statusHeaderContentSchema,
  textHeaderContentSchema,
  z.object({ kind: z.literal("none") }),
]);

export type HeaderContent = z.infer<typeof headerContentSchema>;

/** Stored values that are empty or no longer valid leave the place in the header empty. */
export function parseHeaderContent(raw: string | null | undefined): HeaderContent | null {
  if (!raw) return null;
  try {
    const parsed = headerContentSchema.safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.kind !== "none" ? parsed.data : null;
  } catch {
    return null;
  }
}

export function serializeHeaderContent(content: HeaderContent | null | undefined): string | null | undefined {
  if (content === undefined) return undefined;
  return content === null || content.kind === "none" ? null : JSON.stringify(content);
}

const pageFields = {
  title: z.string().min(1).max(200),
  slug: slugSchema,
  metaDescription: z.string().max(300).nullable().optional(),
  published: z.boolean().optional(),
  /** Not set or `null`: the theme the visitor has chosen. */
  theme: z.enum(THEME_IDS).nullable().optional(),
  customThemeId: z.string().min(1).nullable().optional(),
  headerContent: headerContentSchema.nullable().optional(),
  redirectUrl: redirectUrlSchema.nullable().optional(),
};

function refineAddress({ slug }: { slug?: string }, ctx: z.RefinementCtx) {
  if (!slug) return;
  if (RESERVED_SLUGS.has(slug)) {
    ctx.addIssue({ code: "custom", path: ["slug"], message: `The address "/${slug}" belongs to a fixed part of the site. Choose another one.` });
  }
  if (isReservedForRoutes(slug)) {
    ctx.addIssue({ code: "custom", path: ["slug"], message: `Addresses below "/${slug.split("/", 1)[0]}/" belong to a fixed part of the site. Choose another one.` });
  }
}

const ONE_THEME = { path: ["customThemeId"], message: "A page can have only one theme: a built-in one or one of your own." };
const hasOneTheme = (page: { theme?: string | null; customThemeId?: string | null }) => !(page.theme && page.customThemeId);

export const pageCreateSchema = z
  .object({
    ...pageFields,
    /** Something to write in, so that a new page isn't blank in edit mode. */
    firstBlock: z.enum(["wikiArticle", "pageHeader"]).optional(),
  })
  .superRefine(refineAddress)
  .refine(hasOneTheme, ONE_THEME);

export const pageUpdateSchema = z
  .object({ ...pageFields, title: pageFields.title.optional(), slug: pageFields.slug.optional() })
  .superRefine(refineAddress)
  .refine(hasOneTheme, ONE_THEME);

/**
 * What must not happen to a protected page (home, rules, wiki, news and the
 * other built-in ones), because the rest of the site counts on finding it at
 * its address. Checked against the stored row before a change is written. The
 * answer is the reason in words for the person who tried, or null if OK.
 */
export function protectedSlugChangeError(
  existing: { protected: boolean; slug: string },
  nextSlug: string | undefined,
): string | null {
  if (existing.protected && nextSlug !== undefined && nextSlug !== existing.slug) {
    return "This page is a fixed part of the site, so its address can't be changed.";
  }
  return null;
}

export function protectedRedirectChangeError(
  existing: { protected: boolean; redirectUrl: string | null },
  nextRedirectUrl: string | null | undefined,
): string | null {
  if (existing.protected && nextRedirectUrl !== undefined && nextRedirectUrl !== existing.redirectUrl) {
    return "This page is a fixed part of the site, so it can't forward visitors to another address.";
  }
  return null;
}

/** Only hiding is refused: publishing a protected page that is hidden all the same puts things right. */
export function protectedPublishedChangeError(
  existing: { protected: boolean; published: boolean },
  nextPublished: boolean | undefined,
): string | null {
  if (existing.protected && existing.published && nextPublished === false) {
    return "This page is a fixed part of the site, so it can't be hidden.";
  }
  return null;
}
