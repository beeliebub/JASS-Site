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
