import { revalidatePath } from "next/cache";
import { apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";
import { wikiPageUpdateSchema } from "@/lib/validation/wiki";
import { loadWikiPage, serializeWikiPage } from "@/lib/wiki-entrance/read";
import { contentNote, inTurn, noSuchMethod, readWikiChange, wikiPageNotFound, wikiWriteResponse, withWikiKey } from "@/lib/wiki-entrance/request";
import { loadLinkTargets } from "@/lib/wiki-entrance/warnings";
import { updateWikiPage } from "@/lib/wiki-entrance/write";

export const dynamic = "force-dynamic";
export { noSuchMethod as DELETE, noSuchMethod as POST, noSuchMethod as PUT };

type Context = { params: Promise<{ id: string }> };

export const GET = withWikiKey<Context>(async (_request, _key, { params }) => {
  const { id } = await params;
  const [page, targets, { editingEnabled }] = await Promise.all([
    loadWikiPage(prisma, id),
    loadLinkTargets(prisma),
    getSiteSettings(),
  ]);
  if (!page) return wikiPageNotFound();
  return apiSuccess({ note: contentNote(), editingEnabled, page: serializeWikiPage(page, targets) });
});

export const PATCH = withWikiKey<Context>(async (request, key, { params }) => {
  const { id } = await params;
  const body = await readWikiChange(request, wikiPageUpdateSchema);
  if (body instanceof Response) return body;

  const outcome = await inTurn(key, () => prisma.$transaction((tx) => updateWikiPage(tx, id, body, key)));
  if (outcome.kind === "done" && outcome.page && outcome.changes.length > 0) revalidatePath("/", "layout");
  return wikiWriteResponse(outcome, { dryRun: body.dryRun ?? false, created: false });
});
