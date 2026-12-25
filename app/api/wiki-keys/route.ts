import { apiSuccess, internalError, unauthorized } from "@/lib/api-response";
import { refuse } from "@/lib/audit-entities";
import { recordAuditLog, wikiKeySnapshot } from "@/lib/audit-log";
import { requireOwner } from "@/lib/auth-guard";
import { changeResponse } from "@/lib/change-response";
import { noStore } from "@/lib/panel-gate";
import { prisma } from "@/lib/prisma";
import { readBody } from "@/lib/request-body";
import { wikiKeyCreateSchema } from "@/lib/validation/wiki";
import { generateWikiKey, wikiKeyActor } from "@/lib/wiki-entrance/key";

// `keyHash` stays out of every response: nothing outside lib/wiki-entrance/key.ts has a use for it.
const wikiKeySelect = { id: true, name: true, createdAt: true, createdBy: true, lastUsedAt: true } as const;

// Like app/api/users/**, every handler here starts with requireOwner() and
// none of them checks the site-editing lock: an owner who has just locked the
// site must still be able to take a key away.
export async function GET() {
  if (!(await requireOwner())) return unauthorized();

  try {
    const keys = await prisma.wikiKey.findMany({ select: wikiKeySelect, orderBy: { createdAt: "asc" } });
    return noStore(apiSuccess(keys));
  } catch (error) {
    return internalError(error, "listing the keys for wiki assistants");
  }
}

export async function POST(req: Request) {
  if (!(await requireOwner())) return unauthorized();

  const body = await readBody(req, wikiKeyCreateSchema);
  if (body instanceof Response) return body;
  const { name } = body;

  const response = await changeResponse(
    "Key",
    async (tx, { actorEmail }) => {
      if (await tx.wikiKey.findUnique({ where: { name }, select: { id: true } })) refuse(`There is already a key named "${name}".`);
      // The history tells keys apart by name only, so a name stays with the
      // key that has signed changes with it, even after that key is gone.
      if (await tx.auditLogEntry.findFirst({ where: { actorEmail: wikiKeyActor(body) }, select: { id: true } })) {
        refuse(`A removed key named "${name}" has made changes that are still in the history. Choose another name.`);
      }

      const { key, keyHash } = generateWikiKey();
      const row = await tx.wikiKey.create({ data: { name, keyHash, createdBy: actorEmail }, select: wikiKeySelect });
      await recordAuditLog(tx, { entityType: "WikiKey", entityId: row.id, action: "create", before: null, after: wikiKeySnapshot(row), actorEmail });
      // The only response that ever contains the key itself.
      return { ...row, key };
    },
    { status: 201 },
  );
  return noStore(response);
}
