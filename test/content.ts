import { prisma } from "@/lib/prisma";

/** Columns that only say who touched a row last and when. */
const HOUSEKEEPING = ["createdAt", "createdBy", "updatedAt", "updatedBy"];

/**
 * Everything on the site an admin can change, without its housekeeping. Two
 * dumps are equal exactly if a visitor would see the same site.
 */
export async function dumpContent(): Promise<unknown> {
  const orderBy = { id: "asc" } as const;
  const content = {
    pages: await prisma.page.findMany({ orderBy }),
    blocks: await prisma.block.findMany({ orderBy }),
    cards: await prisma.feature.findMany({ orderBy }),
    ruleSections: await prisma.ruleSection.findMany({ orderBy }),
    rules: await prisma.rule.findMany({ orderBy }),
    posts: await prisma.post.findMany({ orderBy, include: { tags: { select: { id: true }, orderBy } } }),
    tags: await prisma.tag.findMany({ orderBy }),
    navItems: await prisma.navItem.findMany({ orderBy }),
    themes: await prisma.customTheme.findMany({ orderBy }),
    blockTypes: await prisma.blockDefinition.findMany({
      orderBy,
      // Editing a block type replaces its fields, so their ids say nothing.
      include: { fields: { orderBy: { key: "asc" }, omit: { id: true } } },
    }),
    texts: await prisma.contentBlock.findMany({ orderBy: { key: "asc" } }),
    settings: await prisma.siteSettings.findMany(),
  };
  return JSON.parse(JSON.stringify(content, (key, value: unknown) => (HOUSEKEEPING.includes(key) ? undefined : value)));
}

/** Empties the test database, whatever a test has left in it. */
export async function clearDatabase() {
  await prisma.$transaction([
    prisma.navItem.deleteMany(),
    prisma.page.deleteMany(),
    prisma.tag.deleteMany(),
    prisma.customTheme.deleteMany(),
    prisma.blockDefinition.deleteMany(),
    prisma.contentBlock.deleteMany(),
    prisma.siteSettings.deleteMany(),
    prisma.uploadedImage.deleteMany(),
    prisma.wikiKey.deleteMany(),
    prisma.user.deleteMany(),
    prisma.auditLogEntry.deleteMany(),
  ]);
}
