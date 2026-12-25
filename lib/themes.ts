/** Themes and tones. Free of Prisma, because the browser uses this too. The colors of the built-in themes are in app/styles/themes.css. */

import { luminance, moreReadable } from "@/lib/color";

/** Stored with pages and in visitors' browsers, so the ids outlive the names people read. */
export const THEME_IDS = ["parchment", "obsidian", "deepslate", "end", "redstone"] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const THEMES: Record<ThemeId, { label: string; description: string }> = {
  parchment: { label: "Daylight", description: "Paper, dark green and trail-sign yellow. Shown first, unless the device is set to dark." },
  obsidian: { label: "Nightfall", description: "The same at night. Shown first on devices that are set to dark." },
  deepslate: { label: "Deepslate", description: "Dark blue-gray with copper." },
  end: { label: "The End", description: "Deep purple with pale yellow." },
  redstone: { label: "Redstone", description: "Deep red, lit by glowing redstone." },
};

/** What somebody sees who has never chosen a theme: it follows their device. */
export const DAY_THEME: ThemeId = "parchment";
export const NIGHT_THEME: ThemeId = "obsidian";

/** "Your color": a theme made from the one color a visitor picks. Light or dark like the theme they had before. */
export const OWN_DAY_THEME = "own-day";
export const OWN_NIGHT_THEME = "own-night";

export const STORAGE_KEY_THEME = "jass.theme";
/** The color a visitor picked last. It is kept while they have another theme, and only counts with one of the two above. */
export const STORAGE_KEY_COLOR = "jass.accent";

/** The fields of a theme an admin made, and what each is called in the styles. */
export const CUSTOM_THEME_TOKEN_TO_CSS_VAR = {
  background: "--background",
  surface: "--surface",
  surface2: "--surface-2",
  border: "--border",
  borderStrong: "--border-strong",
  foreground: "--foreground",
  muted: "--muted",
  primary: "--primary",
  primaryForeground: "--primary-foreground",
  primaryHover: "--primary-hover",
  accent: "--accent",
  accentForeground: "--accent-foreground",
  danger: "--danger",
  info: "--info",
  online: "--online",
  offline: "--offline",
} as const;

export type CustomThemeTokenField = keyof typeof CUSTOM_THEME_TOKEN_TO_CSS_VAR;

export const CUSTOM_THEME_TOKEN_FIELDS = Object.keys(CUSTOM_THEME_TOKEN_TO_CSS_VAR) as CustomThemeTokenField[];

export type ThemeColors = Record<CustomThemeTokenField, string>;

/** Paper brighter than this is a light theme. It is where black and white text are equally easy to read. */
const DAY_FROM = 0.18;

/**
 * Everything a theme made by an admin has to say in CSS: its sixteen colors,
 * and what the built-in themes set for themselves but nobody should have to
 * pick by hand.
 */
export function themeVariables(colors: ThemeColors): Record<string, string> {
  const day = luminance(colors.background) > DAY_FROM;
  const ink = (field: string) => moreReadable(field, colors.background, colors.foreground);
  return {
    ...Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [CUSTOM_THEME_TOKEN_TO_CSS_VAR[field], colors[field]])),
    "color-scheme": day ? "light" : "dark",
    "--day": day ? "100%" : "0%",
    "--on-info": ink(colors.info),
    "--on-danger": ink(colors.danger),
  };
}

/** What stands in `data-theme` for a theme made by an admin. */
export function customThemeKey(id: string): string {
  return `c-${id}`;
}

export const TONES = ["neutral", "primary", "accent", "info", "warning", "danger"] as const;

export type Tone = (typeof TONES)[number];
