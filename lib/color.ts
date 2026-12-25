/** Calculations with colors written as "#rrggbb". */

export type Rgb = { r: number; g: number; b: number };

/** Accepts `#rgb` or `#rrggbb` in any case. Returns null for anything else. */
export function parseHex(hex: string): Rgb | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const digits = match[1].length === 3 ? match[1].replace(/./g, "$&$&") : match[1];
  const [r, g, b] = [0, 2, 4].map((start) => parseInt(digits.slice(start, start + 2), 16));
  return { r, g, b };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((part) => Math.min(255, Math.max(0, Math.round(part))).toString(16).padStart(2, "0")).join("")}`;
}

/** The three parts as amounts of light instead of as numbers for a screen. */
function linear({ r, g, b }: Rgb): [number, number, number] {
  const part = (value: number) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
  return [part(r), part(g), part(b)];
}

/** How bright a color is, from 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = linear(parseHex(hex) ?? { r: 0, g: 0, b: 0 });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How well one color can be read on another, from 1 to 21. Text needs 4.5. */
export function contrast(one: string, other: string): number {
  const [darker, lighter] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

/** The better of two inks on a field. Asking for the contrast itself is safer than any limit on how bright the field may be. */
export function moreReadable(field: string, one: string, other: string): string {
  return contrast(field, one) >= contrast(field, other) ? one : other;
}

/** Where a color stands on the wheel, in degrees as in OKLCH: red 30, green 140, blue 260. */
export function hueOf(hex: string): number {
  const [r, g, b] = linear(parseHex(hex) ?? { r: 0, g: 0, b: 0 });
  const [l, m, s] = [
    Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b),
  ];
  const degrees = (Math.atan2(0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) * 180) / Math.PI;
  return (degrees + 360) % 360;
}
