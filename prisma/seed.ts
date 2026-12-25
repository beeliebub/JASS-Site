import "dotenv/config";
import type { Prisma } from "@/app/generated/prisma/client";
import { CONTENT_KEYS } from "@/lib/content-keys";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/lib/site-config";
import { STARTER_PAGES, STARTER_TAGS, type StarterBlock } from "@/lib/starter-content";
import { blockDataSchemas } from "@/lib/validation/blocks";

/**
 * Gives an empty database its first pages, and any database the pages the site
 * can't do without. It never changes or deletes what is already there, so it
 * can run on every start (scripts/container-start.sh).
 */

/** Pages with a layout of their own in app/. Their rows only hold the title and keep the address taken. */
const BUILT_IN_PAGES = [
  { slug: "resource", title: "Resource" },
  { slug: "login", title: "Login" },
  { slug: "account", title: "Account" },
  { slug: "admin", title: "Admin" },
  { slug: "panel", title: "Panel" },
];

/** News are dated by the day in UTC, where tomorrow has begun when it is still evening in America. A first post dated tomorrow looks wrong, one dated yesterday doesn't. */
const TODAY = new Date(Date.now() - 12 * 60 * 60 * 1000);

/** What players type in to join: the address given to ./setup.sh, which also asks that server for its status. During development that is localhost, where nobody can join. */
function serverAddress(): string {
  const host = process.env.MC_SERVER_HOST;
  const port = process.env.MC_SERVER_PORT || "25565";
  if (!host || host === "localhost") return siteConfig.ip;
  return port === "25565" ? host : `${host}:${port}`;
}

/** The rows that belong to a block, next to its own data. */
function rowsOf(block: StarterBlock): Partial<Prisma.BlockCreateWithoutPageInput> {
  switch (block.type) {
    case "ruleList":
      return {
        ruleSections: {
          create: block.sections.map(({ title, description = "", rules }, order) => ({
            order,
            title,
            description,
            rules: { create: rules.map((rule, position) => ({ ...rule, order: position })) },
          })),
        },
      };
    case "featureGrid":
      return { features: { create: block.cards.map((card, order) => ({ ...card, order })) } };
    case "postList":
      return { posts: { create: block.posts.map(({ tag, ...post }) => ({ ...post, publishedAt: TODAY, tags: { connect: { name: tag } } })) } };
    default:
      return {};
  }
}

/** All or nothing: a site with half of its first pages would never get the rest. */
async function createStarterContent() {
  const created = await prisma.$transaction(
    async (tx) => {
      if ((await tx.page.count()) > 0) return 0;

      for (const [key, value] of [
        [CONTENT_KEYS.heroName, siteConfig.name],
        [CONTENT_KEYS.heroTagline, siteConfig.tagline],
        [CONTENT_KEYS.serverIp, serverAddress()],
      ]) {
        await tx.contentBlock.upsert({ where: { key }, create: { key, value }, update: {} });
      }
      for (const [name, color] of Object.entries(STARTER_TAGS)) await tx.tag.upsert({ where: { name }, create: { name, color }, update: {} });

      for (const [position, { slug, title, metaDescription, fixed = false, blocks }] of STARTER_PAGES.entries()) {
        await tx.page.create({
          data: {
            slug,
            title,
            metaDescription,
            published: true,
            protected: fixed,
            blocks: {
              create: blocks.map((block, order) => ({ order, type: block.type, data: JSON.stringify(blockDataSchemas[block.type].parse(block.data)), ...rowsOf(block) })),
            },
            navItems: fixed ? { create: { label: title, order: position } } : undefined,
          },
        });
      }
      return STARTER_PAGES.length;
    },
    { timeout: 60_000 },
  );
  console.log(created ? `Created ${created} pages.` : "There are pages already, so none were added.");
}

/** Adds what newer versions need to a database that has pages already. Problems are for an admin to solve, and are only reported. */
async function ensureBuiltInPages() {
  const problems = await prisma.$transaction(async (tx) => {
    for (const { slug, title } of BUILT_IN_PAGES) {
      await tx.page.upsert({ where: { slug }, create: { slug, title, published: true, protected: true }, update: {} });
    }
    const unprotected = await tx.page.findMany({ where: { slug: { in: BUILT_IN_PAGES.map(({ slug }) => slug) }, protected: false }, select: { slug: true } });
    const belowPanel = await tx.page.findMany({ where: { slug: { startsWith: "panel/" } }, select: { slug: true } });
    return [
      ["static-route pages are not protected", unprotected],
      ["custom pages conflict with the /panel route", belowPanel],
    ] as const;
  });
  for (const [problem, pages] of problems) {
    if (pages.length === 0) continue;
    console.error(`FAILED: ${problem}: ${pages.map(({ slug }) => slug).join(", ")}`);
    process.exitCode = 1;
  }
}

createStarterContent()
  .then(ensureBuiltInPages)
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
