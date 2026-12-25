import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OwnBlocksAdmin } from "@/components/admin/own-blocks/own-blocks-admin";
import { getOwnBlocks } from "@/lib/own-blocks";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Own blocks — Admin" };

export default async function AdminOwnBlocksPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  return <OwnBlocksAdmin blocks={await getOwnBlocks()} />;
}
