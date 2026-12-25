import fs from "node:fs";
import { Readable } from "node:stream";
import { editingDisabled, notFound, unauthorized } from "@/lib/api-response";
import { recordAuditLog, resourcePackSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { changeResponse, deletedResponse } from "@/lib/change-response";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { packPath } from "@/lib/uploads";
import { resourcePackUpdateSchema } from "@/lib/validation/resource-pack";

/**
 * Not wrapped in the `lib/api-response.ts` envelope: the answer is the file
 * itself. Public, because the games of all players download it.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pack = await prisma.resourcePack.findUnique({ where: { id } });
  if (!pack) return notFound("Resource pack");

  let filePath: string;
  try {
    filePath = packPath(pack.sha1);
  } catch (error) {
    console.error(`Data-integrity drift: resource pack ${pack.id} has an invalid sha1 "${pack.sha1}".`, error);
    return notFound("Resource pack");
  }

  if (!fs.existsSync(filePath)) {
    console.error(`Data-integrity drift: resource pack ${pack.id} (sha1 ${pack.sha1}) has no file on disk at ${filePath}.`);
    return notFound("Resource pack");
  }

  const etag = `"${pack.sha1}"`;
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304 });
  }

  const body = Readable.toWeb(fs.createReadStream(filePath)) as ReadableStream<Uint8Array>;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Length": String(pack.size),
      "Content-Disposition": `attachment; filename="${escapeHeaderValue(pack.filename)}"`,
      ETag: etag,
      "Cache-Control": "public, no-cache",
    },
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, resourcePackUpdateSchema);
  if (body instanceof Response) return body;

  return changeResponse("Resource pack", async (tx, { actorEmail }) => {
    const existing = await tx.resourcePack.findUnique({ where: { id } });
    if (!existing) return null;

    const updated = await tx.resourcePack.update({ where: { id }, data: { active: body.active } });
    await recordAuditLog(tx, {
      entityType: "ResourcePack",
      entityId: id,
      action: "update",
      before: resourcePackSnapshot(existing),
      after: resourcePackSnapshot(updated),
      actorEmail,
    });
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  return deletedResponse("ResourcePack", id, "Resource pack");
}

function escapeHeaderValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
