import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireOwner } from "@/lib/auth-guard";
import { internalError, unauthorized } from "@/lib/api-response";
import { OWNER_ONLY_AUDIT_ENTITY_TYPES } from "@/lib/audit-entity-types";

/**
 * Everybody who has ever changed something, for the filter above the list of
 * changes (components/admin/audit-log-admin.tsx). An ADMIN doesn't see changes
 * to accounts and keys there, so whoever made only those isn't named either.
 */
export async function GET() {
  if (!(await requireAdmin())) return unauthorized();

  try {
    const hidden = (await requireOwner()) ? [] : [...OWNER_ONLY_AUDIT_ENTITY_TYPES];
    const rows = await prisma.auditLogEntry.groupBy({ by: ["actorEmail"], where: { actorEmail: { not: null }, entityType: { notIn: hidden } } });

    const actorEmails = rows.map((row) => row.actorEmail).filter((email): email is string => email !== null);

    return NextResponse.json({ data: actorEmails }, { status: 200 });
  } catch (error) {
    return internalError(error, "listing who has changed something");
  }
}
