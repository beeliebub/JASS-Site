import { parseHex, type Rgb } from "@/lib/color";

type ThemeColorReference = Readonly<{ token: string; rgb: Rgb }>;

/** The colors of the Daylight theme (app/styles/themes.css). A color in pasted HTML becomes the token whose color is nearest. */
const CANONICAL_THEME_COLORS: readonly ThemeColorReference[] = [
  { token: "--background", rgb: { r: 248, g: 250, b: 244 } },
  { token: "--surface", rgb: { r: 237, g: 242, b: 229 } },
  { token: "--surface-2", rgb: { r: 221, g: 229, b: 210 } },
  // This one is translucent; what counts is how it looks on the background.
  { token: "--border", rgb: { r: 207, g: 209, b: 203 } },
  { token: "--border-strong", rgb: { r: 111, g: 122, b: 105 } },
  { token: "--foreground", rgb: { r: 18, g: 23, b: 15 } },
  { token: "--muted", rgb: { r: 74, g: 85, b: 69 } },
  { token: "--primary", rgb: { r: 19, g: 99, b: 58 } },
  { token: "--accent", rgb: { r: 255, g: 192, b: 30 } },
  { token: "--danger", rgb: { r: 185, g: 45, b: 24 } },
  { token: "--info", rgb: { r: 22, g: 94, b: 156 } },
];

function colorDistanceSquared(left: Rgb, right: Rgb): number {
  return (left.r - right.r) ** 2 + (left.g - right.g) ** 2 + (left.b - right.b) ** 2;
}

function nearestThemeToken(color: string): string | null {
  const rgb = parseHex(color);
  if (!rgb) return null;

  let nearest = CANONICAL_THEME_COLORS[0];
  let nearestDistance = colorDistanceSquared(rgb, nearest.rgb);
  for (const candidate of CANONICAL_THEME_COLORS.slice(1)) {
    const distance = colorDistanceSquared(rgb, candidate.rgb);
    if (distance < nearestDistance) {
      nearest = candidate;
      nearestDistance = distance;
    }
  }
  return `var(${nearest.token})`;
}

function remapCssDeclarationValue(value: string): string {
  const match = /^(\s*)(#[0-9a-f]{3}(?:[0-9a-f]{3})?)(\s*(?:!important\s*)?)$/i.exec(value);
  if (!match) return value;
  const token = nearestThemeToken(match[2]);
  return token ? `${match[1]}${token}${match[3]}` : value;
}

function remapInlineStyle(style: string): string {
  return style.replace(
    /(^|;)(\s*)(color|background|background-color|border-color)(\s*:\s*)([^;]*)/gi,
    (_match, separator: string, spacing: string, property: string, colon: string, value: string) =>
      `${separator}${spacing}${property}${colon}${remapCssDeclarationValue(value)}`,
  );
}

type TagAttribute = {
  leadingStart: number;
  end: number;
  name: string;
  valueStart?: number;
  valueEnd?: number;
};

function parseTagAttributes(tag: string): TagAttribute[] {
  const attributes: TagAttribute[] = [];
  let index = 1;
  while (index < tag.length && !/[\s/>]/.test(tag[index])) index += 1;

  while (index < tag.length) {
    const leadingStart = index;
    while (/\s/.test(tag[index] ?? "")) index += 1;
    if (tag[index] === "/" || tag[index] === ">" || index >= tag.length) break;

    const nameStart = index;
    while (index < tag.length && !/[\s=/>]/.test(tag[index])) index += 1;
    const name = tag.slice(nameStart, index).toLowerCase();
    while (/\s/.test(tag[index] ?? "")) index += 1;

    let valueStart: number | undefined;
    let valueEnd: number | undefined;
    if (tag[index] === "=") {
      index += 1;
      while (/\s/.test(tag[index] ?? "")) index += 1;
      const quote = tag[index] === '"' || tag[index] === "'" ? tag[index] : undefined;
      if (quote) {
        index += 1;
        valueStart = index;
        while (index < tag.length && tag[index] !== quote) index += 1;
        valueEnd = index;
        if (tag[index] === quote) index += 1;
      } else {
        valueStart = index;
        while (index < tag.length && !/[\s>]/.test(tag[index])) index += 1;
        valueEnd = index;
      }
    }

    attributes.push({ leadingStart, end: index, name, valueStart, valueEnd });
  }

  return attributes;
}

function remapStartTag(tag: string): string {
  const attributes = parseTagAttributes(tag);
  const styleAttribute = attributes.find((attribute) => attribute.name === "style" && attribute.valueStart !== undefined);
  const presentationDeclarations: string[] = [];
  const mappedPresentationAttributes = new Set<TagAttribute>();

  for (const attribute of attributes) {
    if ((attribute.name !== "color" && attribute.name !== "bgcolor") || attribute.valueStart === undefined) continue;
    const value = tag.slice(attribute.valueStart, attribute.valueEnd);
    const token = nearestThemeToken(value.trim());
    if (!token) continue;
    const property = attribute.name === "color" ? "color" : "background-color";
    presentationDeclarations.push(`${property}: ${token}`);
    mappedPresentationAttributes.add(attribute);
  }

  const replacements: Array<{ start: number; end: number; text: string }> = [];
  for (const attribute of mappedPresentationAttributes) {
    replacements.push({ start: attribute.leadingStart, end: attribute.end, text: "" });
  }

  if (styleAttribute?.valueStart !== undefined && styleAttribute.valueEnd !== undefined) {
    const authorStyle = remapInlineStyle(tag.slice(styleAttribute.valueStart, styleAttribute.valueEnd));
    const presentationStyle = presentationDeclarations.join(";");
    const separator = presentationStyle && authorStyle.trim() ? ";" : "";
    replacements.push({
      start: styleAttribute.valueStart,
      end: styleAttribute.valueEnd,
      text: `${presentationStyle}${separator}${authorStyle}`,
    });
  } else if (presentationDeclarations.length > 0) {
    const closingStart = tag.search(/\s*\/?>$/);
    replacements.push({
      start: closingStart,
      end: closingStart,
      text: ` style="${presentationDeclarations.join(";")}"`,
    });
  }

  return replacements
    .sort((left, right) => right.start - left.start)
    .reduce((result, replacement) => {
      return `${result.slice(0, replacement.start)}${replacement.text}${result.slice(replacement.end)}`;
    }, tag);
}

function remapHtmlStartTags(html: string): string {
  let result = "";
  let cursor = 0;

  while (cursor < html.length) {
    const tagStart = html.indexOf("<", cursor);
    if (tagStart === -1) return result + html.slice(cursor);
    result += html.slice(cursor, tagStart);

    if (html.startsWith("<!--", tagStart)) {
      const commentEnd = html.indexOf("-->", tagStart + 4);
      if (commentEnd === -1) return result + html.slice(tagStart);
      result += html.slice(tagStart, commentEnd + 3);
      cursor = commentEnd + 3;
      continue;
    }

    let quote: string | undefined;
    let tagEnd = tagStart + 1;
    for (; tagEnd < html.length; tagEnd += 1) {
      const character = html[tagEnd];
      if (quote) {
        if (character === quote) quote = undefined;
      } else if (character === '"' || character === "'") {
        quote = character;
      } else if (character === ">") {
        break;
      }
    }
    if (tagEnd >= html.length) return result + html.slice(tagStart);

    const tag = html.slice(tagStart, tagEnd + 1);
    result += /^<\s*[!/?]/.test(tag) ? tag : remapStartTag(tag);
    cursor = tagEnd + 1;

    const tagName = /^<\s*([a-z0-9:-]+)/i.exec(tag)?.[1].toLowerCase();
    if (tagName === "style" || tagName === "script") {
      const closingStart = html.toLowerCase().indexOf(`</${tagName}`, cursor);
      if (closingStart === -1) return result + html.slice(cursor);
      result += html.slice(cursor, closingStart);
      cursor = closingStart;
    }
  }

  return result;
}

/**
 * Rewrites explicit hex colors in inline style declarations to canonical
 * theme-token refs. Mappable legacy `color`/`bgcolor` hints become real
 * inline CSS because presentation attributes cannot reliably resolve `var()`.
 * Colors inside `<style>` elements, CSS classes, gradients, and URLs stay as
 * they are: finding those reliably would take a parser for CSS.
 */
export function remapColorsToTokens(html: string): string {
  return remapHtmlStartTags(html);
}
