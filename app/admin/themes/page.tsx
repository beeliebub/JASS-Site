import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ThemesAdmin } from "@/components/admin/themes/themes-admin";
import { getOwnThemes } from "@/lib/own-themes";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Themes — Admin" };

export default async function AdminThemesPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  return <ThemesAdmin themes={await getOwnThemes()} />;
}
