import { cache } from "react";
import type { CustomTheme } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { CUSTOM_THEME_TOKEN_FIELDS, customThemeKey, themeVariables, THEME_IDS } from "@/lib/themes";

/** A theme as a page uses it: what stands in `data-theme`, and the rule that gives it its colors unless it is built in. */
export type PageTheme = { key: string; css?: string };

/** One that visitors can choose at the end of every page. */
export type PickableTheme = { key: string; name: string; css: string };

/**
 * The colors were checked when the theme was saved. They are checked again
 * here, because they end up in a style sheet, where a stray character could
 * change the rest of the site.
 */
function themeRule(theme: CustomTheme): string {
  if (!CUSTOM_THEME_TOKEN_FIELDS.every((field) => /^#[0-9a-f]{6}$/i.test(theme[field]))) return "";
  const declarations = Object.entries(themeVariables(theme)).map(([name, value]) => `${name}:${value}`);
  // Named twice, so that it wins over the rules for every page no matter which comes first.
  return `[data-theme="${customThemeKey(theme.id)}"][data-theme]{${declarations.join(";")}}`;
}

/** The theme an admin chose for a page, or null when it follows the visitor. */
export async function resolvePageTheme(page: { theme: string | null; customThemeId: string | null }): Promise<PageTheme | null> {
  if (page.customThemeId) {
    const theme = await prisma.customTheme.findUnique({ where: { id: page.customThemeId } });
    const css = theme && themeRule(theme);
    return css ? { key: customThemeKey(theme.id), css } : null;
  }
  return (THEME_IDS as readonly (string | null)[]).includes(page.theme) ? { key: page.theme! } : null;
}

/** All of them, for admins: any theme can be given to a page. */
export async function getCustomThemes() {
  return prisma.customTheme.findMany({ orderBy: { name: "asc" } });
}

/** Those an admin has put up for visitors to choose. */
export const getPickableThemes = cache(async (): Promise<PickableTheme[]> => {
  const themes = await prisma.customTheme.findMany({ where: { showInPicker: true }, orderBy: { name: "asc" } });
  // This ends up in every page, so it says nothing about who made a theme.
  return themes.map((theme) => ({ key: customThemeKey(theme.id), name: theme.name, css: themeRule(theme) })).filter(({ css }) => css);
});
