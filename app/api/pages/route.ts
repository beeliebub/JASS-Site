import { editingDisabled, unauthorized } from "@/lib/api-response";
import { describeEntity, requirePageFits } from "@/lib/audit-entities";
import { recordAuditLog } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { defaultBlockData } from "@/lib/block-defaults";
import { changeResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { pageCreateSchema, serializeHeaderContent } from "@/lib/validation/pages";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const body = await readBody(req, pageCreateSchema);
  if (body instanceof Response) return body;
  const { headerContent, firstBlock, ...fields } = body;

  return changeResponse(
    "Page",
    async (tx, { actorEmail }) => {
      await requirePageFits(tx, { id: "", slug: fields.slug, redirectUrl: fields.redirectUrl ?? null, customThemeId: fields.customThemeId });

      const page = await tx.page.create({
        data: { published: false, ...fields, headerContent: serializeHeaderContent(headerContent), updatedBy: actorEmail },
      });
      if (firstBlock) {
        const data = firstBlock === "pageHeader" ? { heading: page.title } : defaultBlockData[firstBlock];
        await tx.block.create({ data: { pageId: page.id, type: firstBlock, order: 0, data: JSON.stringify(data), updatedBy: actorEmail } });
      }
      // One entry for the page with everything on it: that is one step, which is also undone in one.
      const after = await describeEntity("Page").loadWhole?.(tx, page.id);
      await recordAuditLog(tx, { entityType: "Page", entityId: page.id, action: "create", before: null, after, actorEmail });
      return page;
    },
    { status: 201 },
  );
}
