import type { CSSProperties } from "react";
import { contrast, rgbToHex } from "@/lib/color";
import { CUSTOM_THEME_TOKEN_FIELDS, CUSTOM_THEME_TOKEN_TO_CSS_VAR, themeVariables, type CustomThemeTokenField, type ThemeColors, type ThemeId } from "@/lib/themes";

/** Everything a theme sets, for the `style` of an element that also has `data-theme`: there the rest follows from it (app/styles/themes.css). */
export function themeStyle(colors: ThemeColors): CSSProperties {
  const { "color-scheme": colorScheme, ...variables } = themeVariables(colors);
  return { ...variables, colorScheme } as CSSProperties;
}

/** The colors of a built-in theme. They are written down in app/styles/themes.css and nowhere else, so the browser is asked for them. */
export function builtInColors(theme: ThemeId): ThemeColors {
  const probe = document.createElement("div");
  probe.dataset.theme = theme;
  document.body.append(probe);
  // An element for each color: one that changes its color may still show the old one when it is read.
  const read = (field: CustomThemeTokenField) => {
    const spot = document.createElement("span");
    spot.style.color = `var(${CUSTOM_THEME_TOKEN_TO_CSS_VAR[field]})`;
    probe.append(spot);
    const [r, g, b, alpha = 1] = (getComputedStyle(spot).color.match(/[\d.]+/g) ?? []).map(Number);
    return { r, g, b, alpha };
  };
  const paper = read("background");
  // The thin lines let the background shine through. A theme of one's own has solid colors only, so they are mixed here.
  const solid = (field: CustomThemeTokenField) => {
    const { alpha, ...ink } = read(field);
    const mix = (part: "r" | "g" | "b") => ink[part] * alpha + paper[part] * (1 - alpha);
    return rgbToHex({ r: mix("r"), g: mix("g"), b: mix("b") });
  };
  const colors = Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [field, solid(field)])) as ThemeColors;
  probe.remove();
  return colors;
}

type Pair = {
  name: string;
  /** One of the colors, or a variable that follows from them. */
  front: CustomThemeTokenField | "--on-danger" | "--on-info";
  back: CustomThemeTokenField;
  /** Something to recognize, not to read: a mark or an edge. */
  mark?: boolean;
};

type Group = {
  title: string;
  colors: Partial<Record<CustomThemeTokenField, string>>;
  /** What has to stand out from what, as far as it depends on these colors. */
  pairs: Pair[];
};

/** The sixteen colors by what they are for, each with where it is seen. */
export const COLOR_GROUPS: Group[] = [
  {
    title: "Paper",
    colors: { background: "Behind everything.", surface: "Behind notices and other boxes.", surface2: "Boxes that have to stand out more, and buttons that are switched off." },
    pairs: [],
  },
  {
    title: "Text",
    colors: { foreground: "Also the thick lines and most buttons.", muted: "Hints and details." },
    pairs: [
      { name: "Text on the background", front: "foreground", back: "background" },
      { name: "Text on boxes", front: "foreground", back: "surface" },
      { name: "Text on stronger boxes", front: "foreground", back: "surface2" },
      { name: "Quiet text on the background", front: "muted", back: "background" },
      { name: "Quiet text on boxes", front: "muted", back: "surface" },
      { name: "Quiet text on stronger boxes", front: "muted", back: "surface2" },
    ],
  },
  {
    title: "Main color",
    colors: { primary: "The top of most pages, and the line below links.", primaryForeground: "What stands on it.", primaryHover: "A button while it is held down." },
    pairs: [
      { name: "Text on the main color", front: "primaryForeground", back: "primary" },
      { name: "Text on the main color, pressed", front: "primaryForeground", back: "primaryHover" },
    ],
  },
  {
    title: "Second color",
    colors: { accent: "The name of the site, and signs that lead somewhere.", accentForeground: "What stands on it." },
    pairs: [{ name: "Text on the second color", front: "accentForeground", back: "accent" }],
  },
  {
    title: "Lines",
    colors: { borderStrong: "Around fields and small buttons.", border: "Between the entries of a list." },
    pairs: [{ name: "Edges of fields on the background", front: "borderStrong", back: "background", mark: true }],
  },
  {
    title: "Messages",
    colors: { danger: "Something went wrong, or is about to be deleted.", info: "Notices that are good to know, and page tops in this color." },
    pairs: [
      { name: "Error messages on the background", front: "danger", back: "background" },
      { name: "Text on the color for danger", front: "--on-danger", back: "danger" },
      { name: "Text on the color for information", front: "--on-info", back: "info" },
    ],
  },
  {
    title: "Server state",
    colors: { online: "The mark beside a server that answers.", offline: "The mark beside one that doesn’t." },
    pairs: [
      { name: "“Server is up” on the background", front: "online", back: "background", mark: true },
      { name: "“Server is down” on the background", front: "offline", back: "background", mark: true },
    ],
  },
];

export type Measured = {
  name: string;
  front: string;
  back: string;
  mark: boolean;
  good: boolean;
  /** What to say about it if it isn't good. */
  verdict: string;
};

/** How well the two colors of a pair can be told apart, in words. The limits are those of the web's accessibility rules. */
export function measure({ name, front, back, mark = false }: Pair, colors: ThemeColors): Measured {
  const ink = front.startsWith("--") ? themeVariables(colors)[front] : colors[front as CustomThemeTokenField];
  const needed = mark ? 3 : 4.5;
  // Rounded down, or a 4.46 would be called a 4.5 that isn't enough.
  const value = Math.floor(contrast(ink, colors[back]) * 10) / 10;
  const good = value >= needed;
  const doing = mark ? "see" : "read";
  return { name, front: ink, back: colors[back], mark, good, verdict: `hard to ${doing}, with a contrast of ${value} instead of ${needed}` };
}

export const hardToRead = (colors: ThemeColors) => COLOR_GROUPS.flatMap(({ pairs }) => pairs.map((pair) => measure(pair, colors))).filter(({ good }) => !good);
