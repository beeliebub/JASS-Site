import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { editingDisabled, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { recordAuditLog, resourcePackSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { uploadResponse } from "@/lib/file-upload";
import { findPackProblem, MAX_PACK_BYTES } from "@/lib/resource-pack-file";
import { packPath, tempPackPath } from "@/lib/uploads";

const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const filename = readableFilename(req.headers.get("x-filename"));
  const shareFromId = req.headers.get("x-share-uuid-from")?.trim() || null;

  return uploadResponse(req, {
    name: "Resource pack",
    maxBytes: MAX_PACK_BYTES,
    tempPath: tempPackPath(),
    recognize: (head) => (head.subarray(0, 4).equals(ZIP_MAGIC) ? "zip" : null),
    unrecognized: "This isn’t a zip file, so it can’t be a resource pack.",
    findProblem,
    finalPath: ({ sha1 }) => packPath(sha1),
    async record(tx, { sha1, size }, { actorEmail }) {
      const same = await tx.resourcePack.findUnique({ where: { sha1 } });
      if (same && fs.existsSync(packPath(sha1))) refuse(`This pack is already here, as “${same.filename}”.`);
      // Its file was lost and is now put back. The pack keeps its address, so what the Minecraft server says about it is right again.
      if (same) return same;

      const source = shareFromId ? await tx.resourcePack.findUnique({ where: { id: shareFromId }, select: { uuid: true } }) : null;
      if (shareFromId && !source) refuse("The pack whose id this one should keep has been deleted. Reload the page and try again.");

      const pack = await tx.resourcePack.create({
        data: { filename, size, sha1, uuid: source?.uuid ?? crypto.randomUUID(), uploadedBy: actorEmail },
      });
      await recordAuditLog(tx, {
        entityType: "ResourcePack",
        entityId: pack.id,
        action: "create",
        before: null,
        after: resourcePackSnapshot(pack),
        actorEmail,
      });
      return pack;
    },
  });
}

async function findProblem(file: string, size: number): Promise<string | null> {
  const handle = await fs.promises.open(file);
  try {
    return await findPackProblem(size, async (start, end) => {
      const bytes = Buffer.alloc(end - start);
      await handle.read(bytes, 0, bytes.length, start);
      return bytes;
    });
  } finally {
    await handle.close();
  }
}

/**
 * The name for lists and for the downloaded file, never for a path on the
 * server. It arrives percent-encoded, because a header can't hold every letter,
 * and it leaves in the header of the download, so only plain letters stay.
 */
function readableFilename(raw: string | null): string {
  const fallback = "resource-pack.zip";
  let name: string;
  try {
    name = decodeURIComponent(raw ?? "");
  } catch {
    return fallback;
  }
  const plain = path
    .basename(name)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^ -~]+/g, "-")
    .trim()
    .slice(-200);
  return /[a-z0-9].*\.zip$/i.test(plain) ? plain : fallback;
}
