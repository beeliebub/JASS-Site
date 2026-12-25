import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuditLogAdmin } from "@/components/admin/audit-log-admin";
import { AUDIT_ENTITY_TYPES, OWNER_ONLY_AUDIT_ENTITY_TYPES } from "@/lib/audit-entity-types";
import { prisma } from "@/lib/prisma";
import { isOwnerRole } from "@/lib/roles";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Changes — Admin" };

type ChangesPageProps = { searchParams: Promise<{ by?: string | string[]; kind?: string | string[] }> };

export default async function ChangesPage({ searchParams }: ChangesPageProps) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const { by, kind } = await searchParams;
  const kinds = AUDIT_ENTITY_TYPES.filter((type) => isOwnerRole(session.user.role) || !OWNER_ONLY_AUDIT_ENTITY_TYPES.includes(type));
  const initialFilter = { actor: typeof by === "string" ? by : "", kind: kinds.find((type) => type === kind) ?? "" };

  const accounts = await prisma.user.findMany({ select: { email: true, name: true } });
  const names = Object.fromEntries(accounts.flatMap(({ email, name }) => (name ? [[email, name]] : [])));

  return <AuditLogAdmin viewer={session.user.email ?? ""} names={names} kinds={kinds} initialFilter={initialFilter} />;
}
