/**
 * The colors of the drawings. Each ink is a CSS variable (`--i-grass`, see app/styles/themes.css) that every theme
 * works out from its own colors, so one drawing fits all themes, also those made by an admin.
 */
const INKS = [
  "grass", "leaf", "pine", "water", "lava", "soil", "sand", "path", "snow",
  "stone", "slate", "ore",
  "wood", "straw", "claim", "roof", "wall", "glass", "iron", "cloth", "skin", "red", "paper", "white", "dark",
] as const;

export type Ink = (typeof INKS)[number];

/**
 * What a cube is made of: an ink, or an ink with a small step toward the shade ("wood.14") or the light ("wood.-8"),
 * in percent. "ghost" is a block that is only penciled in: it is drawn as an outline and hides nothing.
 */
export type Material = Ink | `${Ink}.${number}` | "ghost";

/** The three faces of a cube that can be seen. */
export const TOP = 0;
export const LEFT = 1;
export const RIGHT = 2;
export type Face = typeof TOP | typeof LEFT | typeof RIGHT;

/** How the light falls on a face. */
export const SUN = 0;
export const SHADOW = 1;
export const INDOORS = 2;
export type Tone = typeof SUN | typeof SHADOW | typeof INDOORS;

/** Percent of shade ink for the top, the left and the right face. */
const SHADE: Record<Tone, Record<Face, number>> = {
  [SUN]: { [TOP]: 0, [LEFT]: 11, [RIGHT]: 24 },
  [SHADOW]: { [TOP]: 15, [LEFT]: 24, [RIGHT]: 24 },
  [INDOORS]: { [TOP]: 30, [LEFT]: 36, [RIGHT]: 46 },
};

/** White stays white in half light: these take only a part of the shade. */
const PALE: ReadonlySet<string> = new Set<Ink>(["paper", "white", "snow"]);
const PALE_SHARE = 0.55;

/** The ink of a material without its step: "wood.14" is "wood". */
export function inkOf(material: Material): Ink | "ghost" {
  return material.split(".")[0] as Ink | "ghost";
}

/** The `fill` of a face, as CSS. */
export function fillFor(material: Material, face: Face, tone: Tone): string {
  const [ink, step] = material.split(".");
  const color = `var(--i-${ink})`;
  const shade = SHADE[tone][face] * (PALE.has(ink) ? PALE_SHARE : 1) + (step ? Number(step) : 0);
  if (shade > 0) return `color-mix(in oklab,${color} ${100 - shade}%,var(--i-shade))`;
  if (shade < 0) return `color-mix(in oklab,${color} ${100 + shade}%,var(--i-light))`;
  return color;
}
