import type { CSSProperties } from "react";

/** How big a picture block shows its picture. The limits are the ones of its rule in lib/validation/blocks.ts. */
export type ImageSize = {
  sizeMode?: "scale" | "custom" | null;
  scale?: number | null;
  width?: number | null;
  height?: number | null;
  /** The real size of the picture, as far as it is known. */
  naturalWidth?: number;
  naturalHeight?: number;
};

export const SCALE_MIN = 10;
export const SCALE_MAX = 100;
export const DIMENSION_MIN = 1;
export const DIMENSION_MAX = 2000;

/**
 * With only one of width and height, the other follows the picture's own shape. With both, the picture is cropped.
 * Wherever the width is known the height is left open, so that a picture keeps its shape in a column that is narrower.
 */
export function buildImageStyle({ sizeMode, scale, width, height, naturalWidth, naturalHeight }: ImageSize): CSSProperties {
  if (sizeMode === "scale" && scale) return { width: `${scale}%`, height: "auto" };
  if (sizeMode !== "custom" || !(width || height)) return {};
  const shown = width ?? (height && naturalWidth && naturalHeight ? Math.round((height * naturalWidth) / naturalHeight) : null);
  if (!shown) return { width: "auto", height: `${height}px` };
  return { width: `${shown}px`, height: "auto", aspectRatio: width && height ? `${width} / ${height}` : undefined };
}
