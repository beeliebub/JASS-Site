import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ThemeEditor } from "@/components/admin/themes/theme-editor";
import { getOwnTheme } from "@/lib/own-themes";
import { getSession } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const theme = (await getSession())?.user && (await getOwnTheme((await params).id));
  return { title: theme ? `Edit “${theme.name}” — Admin` : "Themes — Admin" };
}

export default async function AdminThemePage({ params }: Props) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const theme = await getOwnTheme((await params).id);
  if (!theme) notFound();
  return <ThemeEditor theme={theme} />;
}
