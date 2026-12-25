import { inkOf, LEFT, RIGHT, TOP, type Face, type Ink } from "./inks";
import { faceAt, type Surface } from "./surface";
import { B, hash, type Model } from "./voxel";

/**
 * Where the pens go. Every line lies between two triangles of the grid, and what is on both sides decides which pen
 * draws it:
 *
 * - `outline`: something meets the empty paper
 * - `step`: a jump in depth of more than two blocks, so something stands in front of something else
 * - `fold`: a smaller jump, or an inner corner
 * - `light`: an outer corner, where the edge catches the light
 * - `joint`: a change of material, and here and there the gap between two blocks of rock
 */
export type Pen = "outline" | "step" | "fold" | "light" | "joint";

/** For each pen the steps it draws, as pairs of points. */
export type PenSteps = Record<Pen, number[]>;

const DEEP_STEP = 2 * B;

/** Only rock shows gaps between its blocks. Everywhere else they would only be noise. */
const JOINTED: ReadonlySet<string> = new Set<Ink | "ghost">(["stone", "slate", "ore", "ghost"]);

/** The three directions of the grid. */
const ALONG_X = 0;
const ALONG_Z = 1;
const UPRIGHT = 2;
type Direction = typeof ALONG_X | typeof ALONG_Z | typeof UPRIGHT;

/** Which coordinate stays the same along a gap between two blocks, for each face and direction. */
const GAP_AT: Record<Face, Partial<Record<Direction, "x" | "y" | "z">>> = {
  [TOP]: { [ALONG_X]: "z", [ALONG_Z]: "x" },
  [LEFT]: { [ALONG_X]: "y", [UPRIGHT]: "x" },
  [RIGHT]: { [ALONG_Z]: "y", [UPRIGHT]: "z" },
};

/** @param joints the share of gaps between blocks that is drawn, from 0 to 1 */
export function penSteps(model: Model, surface: Surface, joints: number): PenSteps {
  const { columns, rows, shift, material, x, y, z } = surface;
  const steps: PenSteps = { outline: [], step: [], fold: [], light: [], joint: [] };
  const inks = model.materials.map((name) => (name === null ? "" : inkOf(name)));

  /** The height of the face in triangle `t` where it touches a point of the grid. */
  const heightAt = (t: number, column: number, row: number): number => {
    const face = surface.face[t];
    if (face === TOP) return y[t] + 1;
    return face === LEFT ? z[t] + 1 - (row - shift) : x[t] + 1 - (column - shift);
  };

  const isOuterCorner = (t1: number, t2: number): boolean => {
    const [first, second] = surface.face[t1] < surface.face[t2] ? [t1, t2] : [t2, t1];
    const topMeetsLeft = surface.face[first] === TOP && surface.face[second] === LEFT;
    return topMeetsLeft ? z[first] === z[second] : x[first] === x[second];
  };

  /** Whether a line inside one face is a gap between two blocks, and one of those that are drawn. */
  const isDrawnGap = (face: Face, direction: Direction, height: number, column: number, row: number): boolean => {
    const at = { x: column - shift + height, y: height, z: row - shift + height };
    const across = GAP_AT[face][direction];
    if (!across || at[across] % B !== 0) return false;
    const layer = Math.floor((direction === UPRIGHT ? height - 1 : height) / B);
    return hash(Math.floor(at.x / B), layer * 7 + direction, Math.floor(at.z / B), face) < joints;
  };

  const penBetween = (t1: number, t2: number, column1: number, row1: number, column2: number, row2: number, direction: Direction): Pen | null => {
    const height = heightAt(t1, column1, row1);
    const jump = Math.max(Math.abs(height - heightAt(t2, column1, row1)), Math.abs(heightAt(t1, column2, row2) - heightAt(t2, column2, row2)));
    if (jump > 0) return jump > DEEP_STEP ? "step" : "fold";
    const face = faceAt(surface, t1);
    if (face !== surface.face[t2]) return isOuterCorner(t1, t2) ? "light" : "fold";
    const ink = inks[material[t1]];
    if (material[t1] !== material[t2]) return ink === inks[material[t2]] ? null : "joint";
    return JOINTED.has(ink) && isDrawnGap(face, direction, height, column1, row1) ? "joint" : null;
  };

  /** `t1` and `t2` are the triangles on both sides of a line, or -1 outside the grid. */
  const consider = (t1: number, t2: number, column1: number, row1: number, column2: number, row2: number, direction: Direction): void => {
    const first = t1 >= 0 && material[t1] > 0;
    const second = t2 >= 0 && material[t2] > 0;
    if (!first && !second) return;
    const pen = first && second ? penBetween(t1, t2, column1, row1, column2, row2, direction) : "outline";
    if (pen) steps[pen].push(row1 * columns + column1, row2 * columns + column2);
  };

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const right = (row * columns + column) * 2;
      const left = right + 1;
      const hasRight = column < columns - 1;
      const hasBelow = row < rows - 1;
      if (hasRight) consider(hasBelow ? right : -1, row > 0 ? right - columns * 2 + 1 : -1, column, row, column + 1, row, ALONG_X);
      if (hasBelow) consider(hasRight ? left : -1, column > 0 ? right - 2 : -1, column, row, column, row + 1, ALONG_Z);
      if (hasRight && hasBelow) consider(right, left, column, row, column + 1, row + 1, UPRIGHT);
    }
  }
  return steps;
}
