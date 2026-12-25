import { unauthorized } from "@/lib/api-response";
import { requireOwner } from "@/lib/auth-guard";
import { deletedResponse } from "@/lib/change-response";

/** Revokes a key. Every request looks its key up again, so this takes effect at once. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireOwner())) return unauthorized();

  const { id } = await params;
  return deletedResponse("WikiKey", id, "Key");
}
