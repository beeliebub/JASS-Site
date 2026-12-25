import type { CustomThemeTokenField, Tone } from "@/lib/themes";

/** What people call the colors of a theme, in its editor and in the list of changes. */
export const THEME_COLOR_NAMES: Record<CustomThemeTokenField, string> = {
  background: "Background",
  surface: "Boxes",
  surface2: "Stronger boxes",
  foreground: "Text",
  muted: "Quiet text",
  borderStrong: "Edges of fields",
  border: "Thin lines",
  primary: "Main color",
  primaryForeground: "Text on the main color",
  primaryHover: "Main color, pressed",
  accent: "Second color",
  accentForeground: "Text on the second color",
  danger: "Danger",
  info: "Information",
  online: "Server is up",
  offline: "Server is down",
};

/** The colors a block can have. They are called the same as in the theme they come from. */
export const TONE_NAMES: Record<Tone, string> = {
  neutral: "Plain",
  primary: THEME_COLOR_NAMES.primary,
  accent: THEME_COLOR_NAMES.accent,
  info: THEME_COLOR_NAMES.info,
  warning: "Warning",
  danger: THEME_COLOR_NAMES.danger,
};
