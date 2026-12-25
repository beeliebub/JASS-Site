import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireOwner } from "@/lib/auth-guard";
import { badRequest, internalError, unauthorized } from "@/lib/api-response";
import { AUDIT_ENTITY_TYPES, extractPageId, type AuditLogEntryRow } from "@/lib/audit-log";
import { OWNER_ONLY_AUDIT_ENTITY_TYPES } from "@/lib/audit-entity-types";
import { whyNotUndoable } from "@/lib/audit-undo";

const PAGE_SIZE = 50;

const idFrom = (json: string | null, field: string): string | null => {
  try {
    const value: unknown = json === null ? null : (JSON.parse(json) as Record<string, unknown> | null)?.[field];
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
};

/** The page each entry is about, as far as it still exists: directly, or by way of the block a card, rule or post is in. */
async function loadPagesOf(rows: AuditLogEntryRow[]) {
  const parents = rows.map((row) => {
    const snapshot = row.before ?? row.after;
    return { id: row.id, pageId: extractPageId(row), blockId: idFrom(snapshot, "blockId"), sectionId: idFrom(snapshot, "sectionId") };
  });
  const select = { id: true, slug: true, title: true } as const;
  const ids = (field: "pageId" | "blockId" | "sectionId") => [...new Set(parents.map((parent) => parent[field]).filter((id) => id !== null))];
  const [pages, blocks, sections] = await Promise.all([
    prisma.page.findMany({ where: { id: { in: ids("pageId") } }, select }),
    prisma.block.findMany({ where: { id: { in: ids("blockId") } }, select: { id: true, page: { select } } }),
    prisma.ruleSection.findMany({ where: { id: { in: ids("sectionId") } }, select: { id: true, block: { select: { page: { select } } } } }),
  ]);

  const byParent = new Map([
    ...pages.map((page) => [page.id, page] as const),
    ...blocks.map(({ id, page }) => [id, page] as const),
    ...sections.map(({ id, block }) => [id, block?.page] as const),
  ]);
  return new Map(parents.map(({ id, pageId, blockId, sectionId }) => [id, byParent.get(pageId ?? blockId ?? sectionId ?? "")]));
}

/**
 * Paginated (page-number, not cursor), newest-first. Response shape is
 * `{ data, page, totalPages }` (a plain `NextResponse.json`, not
 * `apiSuccess`) -- `apiSuccess`'s envelope only has room for one top-level
 * `data` key, and this route needs sibling `page`/`totalPages` alongside it
 * per this route's API contract.
 */
export async function GET(req: Request) {
  if (!(await requireAdmin())) return unauthorized();

  const { searchParams } = new URL(req.url);
  const entityType = searchParams.get("entityType");
  const entityId = searchParams.get("entityId");
  const actorEmail = searchParams.get("actorEmail");
  const pageParam = searchParams.get("page");

  if (entityType && !(AUDIT_ENTITY_TYPES as readonly string[]).includes(entityType)) {
    return badRequest(`Unknown entityType "${entityType}".`);
  }

  const page = pageParam ? Number.parseInt(pageParam, 10) : 1;
  if (!Number.isInteger(page) || page < 1) {
    return badRequest(`Invalid page "${pageParam}".`);
  }

  // Accounts and wiki keys are owner-only everywhere else in this codebase
  // (/api/users/** and /api/wiki-keys/** all gate on requireOwner()) -- a
  // plain ADMIN must not be able to browse them through the audit trail just
  // because it's a different route.
  const isOwner = await requireOwner();
  if (entityType && OWNER_ONLY_AUDIT_ENTITY_TYPES.includes(entityType) && !isOwner) return unauthorized();

  try {
    const where = {
      ...(entityType ? { entityType } : isOwner ? {} : { entityType: { notIn: [...OWNER_ONLY_AUDIT_ENTITY_TYPES] } }),
      ...(entityId ? { entityId } : {}),
      ...(actorEmail ? { actorEmail } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.auditLogEntry.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.auditLogEntry.count({ where }),
    ]);

    const pageOf = await loadPagesOf(rows);
    const data = rows.map((row) => {
      const resolvedPage = pageOf.get(row.id);
      return {
        ...row,
        pageSlug: resolvedPage?.slug ?? null,
        pageTitle: resolvedPage?.title ?? null,
        whyNotUndoable: whyNotUndoable(row),
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    return NextResponse.json({ data, page, totalPages }, { status: 200 });
  } catch (error) {
    return internalError(error, "listing the changes");
  }
}
