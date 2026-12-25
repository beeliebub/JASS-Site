import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { OwnBlockEditor } from "@/components/admin/own-blocks/own-block-editor";
import { getOwnBlock } from "@/lib/own-blocks";
import { getSession } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = (await getSession())?.user && (await getOwnBlock((await params).id));
  return { title: found ? `Edit “${found.block.name}” — Admin` : "Own blocks — Admin" };
}

export default async function AdminOwnBlockPage({ params }: Props) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const found = await getOwnBlock((await params).id);
  if (!found) notFound();
  return <OwnBlockEditor {...found} />;
}
