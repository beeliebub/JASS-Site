import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OwnBlockEditor } from "@/components/admin/own-blocks/own-block-editor";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "New own block — Admin" };

export default async function AdminNewOwnBlockPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  return <OwnBlockEditor pages={[]} />;
}
