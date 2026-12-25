import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ThemeEditor } from "@/components/admin/themes/theme-editor";
import { getOwnThemes } from "@/lib/own-themes";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "New theme — Admin" };

/** `?from=` names the theme to copy. */
export default async function AdminNewThemePage({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const [{ from }, themes] = await Promise.all([searchParams, getOwnThemes()]);
  return <ThemeEditor key={String(from)} ownThemes={themes} copyOf={themes.find(({ id }) => id === from)} />;
}
