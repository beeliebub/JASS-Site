import { Readable } from "node:stream";
import { internalError, notFound, unauthorized } from "@/lib/api-response";
import { requireOwner } from "@/lib/auth-guard";
import { openBackup } from "@/lib/backups";

/**
 * Hands out a copy of the whole database, and with it the hashed passwords of
 * all accounts. An ADMIN can read neither anywhere else, so this is for owners
 * and developers. The answer is the file itself, not the usual envelope.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  if (!(await requireOwner())) return unauthorized();

  const { name } = await params;
  try {
    const file = await openBackup(name);
    if (!file) return notFound("Backup");
    const { size } = await file.stat();
    return new Response(Readable.toWeb(file.createReadStream()) as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(size),
        // Under its own name, by which ./setup.sh recognizes it when it is put back.
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return internalError(error, "handing out a backup");
  }
}
