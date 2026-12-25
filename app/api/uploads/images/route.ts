import { editingDisabled, unauthorized } from "@/lib/api-response";
import { recordAuditLog, uploadedImageSnapshot } from "@/lib/audit-log";
import { requireAdmin, requireEditingEnabled } from "@/lib/auth-guard";
import { uploadResponse } from "@/lib/file-upload";
import { imagePath, imageUrl, tempImagePath } from "@/lib/uploads";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

type ImageFormat = {
  ext: "png" | "jpg" | "gif" | "webp";
  mime: string;
};

function detectImageFormat(buf: Buffer): ImageFormat | null {
  if (buf.length >= 4 && buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) {
    return { ext: "png", mime: "image/png" };
  }
  if (buf.length >= 3 && buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (buf.length >= 4 && buf.subarray(0, 4).equals(Buffer.from([0x47, 0x49, 0x46, 0x38]))) {
    return { ext: "gif", mime: "image/gif" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).equals(Buffer.from([0x52, 0x49, 0x46, 0x46])) &&
    buf.subarray(8, 12).equals(Buffer.from([0x57, 0x45, 0x42, 0x50]))
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  return uploadResponse(req, {
    name: "Picture",
    maxBytes: MAX_IMAGE_BYTES,
    tempPath: tempImagePath(),
    recognize: detectImageFormat,
    unrecognized: "This file isn’t a picture that the site can show. PNG, JPEG, GIF and WebP work.",
    finalPath: ({ sha1, kind }) => imagePath(sha1, kind.ext),
    async record(tx, { sha1, size, kind }, { actorEmail }) {
      // The same picture again is no change: whoever uploads it gets the one that is there. If the file of that one was
      // lost, this puts it back.
      let image = await tx.uploadedImage.findUnique({ where: { sha1 } });
      if (!image) {
        image = await tx.uploadedImage.create({ data: { sha1, size, ...kind, uploadedBy: actorEmail } });
        await recordAuditLog(tx, {
          entityType: "UploadedImage",
          entityId: image.id,
          action: "create",
          before: null,
          after: uploadedImageSnapshot(image),
          actorEmail,
        });
      }
      return { id: image.id, url: imageUrl(image), size: image.size };
    },
  });
}
