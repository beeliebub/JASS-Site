import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { findRedirectCycle } from "@/lib/page-redirects";
import { prisma } from "@/lib/prisma";
import { clearDatabase } from "@/test/content";

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.example");
  await prisma.page.create({ data: { id: "map", slug: "map", title: "Map" } });
  await prisma.page.create({ data: { id: "there", slug: "there", title: "There", redirectUrl: "https://site.example/map" } });
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await clearDatabase();
});
afterAll(() => prisma.$disconnect());

const isCircle = async (redirectUrl: string) => (await findRedirectCycle(prisma, { pageId: "map", pageSlug: "map", redirectUrl })) !== null;

it.each(["/map", "/map/?a#b", "/there", "https://site.example/map", "https://www.site.example/map", "http://site.example/map", "//site.example/map", "https://site.example/there"])(
  "a page can't send visitors in a circle through %s",
  async (address) => expect(await isCircle(address)).toBe(true),
);

it.each(["/", "/rules", "https://site.example/rules", "https://map.site.example/map", "https://elsewhere.example/map"])("a page can send visitors to %s", async (address) => expect(await isCircle(address)).toBe(false));
