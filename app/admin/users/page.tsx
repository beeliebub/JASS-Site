import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UsersAdmin } from "@/components/admin/users-admin";
import { prisma } from "@/lib/prisma";
import { isOwnerRole } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { siteUrl } from "@/lib/site-url";

export const metadata: Metadata = { title: "Accounts — Admin" };

export default async function AccountsPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");
  // The routes behind this page check it again for themselves.
  if (!isOwnerRole(session.user.role)) redirect("/admin");

  const accounts = await prisma.user.findMany({
    select: { id: true, email: true, name: true, role: true },
    orderBy: { createdAt: "asc" },
  });
  return <UsersAdmin accounts={accounts} ownId={session.user.id} signInUrl={`${siteUrl()}/login`} />;
}
