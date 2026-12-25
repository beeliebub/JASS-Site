import { badRequest, editingDisabled, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { recordAuditLog, siteSettingsSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled, requireOwner } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { readBody } from "@/lib/request-body";
import { requireSeen, withSeen } from "@/lib/revision";
import { SITE_SETTINGS_ID } from "@/lib/site-settings";
import { OWNER_ONLY_SETTINGS, siteSettingsUpdateSchema } from "@/lib/validation/site-settings";

export async function PUT(req: Request) {
  if (!(await requireAdmin())) return unauthorized();

  const body = await readBody(req, withSeen(siteSettingsUpdateSchema));
  if (body instanceof Response) return body;

  const { was, ...changes } = body;
  const ownerOnly = OWNER_ONLY_SETTINGS.find((name) => changes[name] !== undefined);
  if (ownerOnly) {
    if (!(await requireOwner())) return unauthorized("Only an owner or developer can do this.");
    if (Object.keys(changes).some((key) => key !== ownerOnly)) return badRequest(`${ownerOnly} must be updated by itself.`);
  } else if (!(await requireEditingEnabled())) {
    return editingDisabled();
  }

  const { wikiHouseRules, ...fields } = changes;
  const data = { ...fields, ...(wikiHouseRules === undefined ? {} : { wikiHouseRules: wikiHouseRules || null }) };

  return changeResponse("Settings", async (tx, { actorEmail }) => {
    for (const imageId of [data.faviconImageId, data.embedImageId]) {
      if (imageId && !(await tx.uploadedImage.findUnique({ where: { id: imageId }, select: { id: true } }))) {
        refuse("The chosen picture no longer exists. Upload it again.");
      }
    }

    // Until the first change there is no row; a new one holds the default of every setting.
    const where = { id: SITE_SETTINGS_ID };
    const existing = (await tx.siteSettings.findUnique({ where })) ?? (await tx.siteSettings.create({ data: where }));
    requireSeen({ stored: existing, next: data, was });
    // Without a change there is nothing to write down, or to undo.
    if ((Object.keys(data) as (keyof typeof data)[]).every((name) => data[name] === existing[name])) return { saved: true };

    const saved = await tx.siteSettings.update({ where, data: { ...data, updatedBy: actorEmail } });
    await recordAuditLog(tx, {
      entityType: "SiteSettings",
      entityId: SITE_SETTINGS_ID,
      action: "update",
      before: siteSettingsSnapshot(existing),
      after: siteSettingsSnapshot(saved),
      actorEmail,
    });
    return { saved: true };
  });
}
