import { cache } from "react";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { CUSTOM_THEME_TOKEN_FIELDS, type CustomThemeTokenField } from "@/lib/themes";

/** The themes admins make themselves, with the pages that have them, for /admin/themes. How a theme reaches a page is in lib/custom-themes.ts. */

const select = {
  id: true,
  name: true,
  showInPicker: true,
  ...(Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [field, true])) as Record<CustomThemeTokenField, true>),
  pages: { select: { slug: true, title: true }, orderBy: { title: "asc" } },
} satisfies Prisma.CustomThemeSelect;

export const getOwnThemes = () => prisma.customTheme.findMany({ select, orderBy: { name: "asc" } });

export const getOwnTheme = cache((id: string) => prisma.customTheme.findUnique({ where: { id }, select }));

export type OwnTheme = Awaited<ReturnType<typeof getOwnThemes>>[number];
