import { revalidatePath } from "next/cache";
import { apiError, apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { wikiPageCreateSchema } from "@/lib/validation/wiki";
import { loadWikiPages, serializeWikiPage, summarizeWikiPage } from "@/lib/wiki-entrance/read";
import { contentNote, inTurn, noSuchMethod, readWikiChange, wantsEverything, wikiWriteResponse, withWikiKey } from "@/lib/wiki-entrance/request";
import { loadLinkTargets } from "@/lib/wiki-entrance/warnings";
import { createWikiPage } from "@/lib/wiki-entrance/write";

export const dynamic = "force-dynamic";
export { noSuchMethod as DELETE, noSuchMethod as PATCH, noSuchMethod as PUT };

export const GET = withWikiKey(async (request, key) => {
  const everything = wantsEverything(request);
  if (new URL(request.url).searchParams.has("include") && !everything) {
    return apiError(400, "bad_request", "The only option here is ?include=content, which returns every page in full.");
  }

  return inTurn(key, async () => {
    const [pages, targets, { editingEnabled }] = await Promise.all([loadWikiPages(prisma), loadLinkTargets(prisma), getSiteSettings()]);
    return apiSuccess({
      note: contentNote(),
      editingEnabled,
      pageCount: pages.length,
      pages: everything ? pages.map((page) => serializeWikiPage(page, targets)) : pages.map(summarizeWikiPage),
    });
  });
});

export const POST = withWikiKey(async (request, key) => {
  const body = await readWikiChange(request, wikiPageCreateSchema);
  if (body instanceof Response) return body;

  const outcome = await inTurn(key, () => prisma.$transaction((tx) => createWikiPage(tx, body, key)));
  if (outcome.kind === "done" && outcome.page) revalidatePath("/", "layout");
  return wikiWriteResponse(outcome, { dryRun: body.dryRun ?? false, created: true });
});
