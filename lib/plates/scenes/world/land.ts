import { ground, oak, pine } from "../../parts/land";
import { B, hash, type Model } from "../../voxel";

/** The size of the land in blocks, and the height of its flat part. */
export const SIZE = 30;
export const LEVEL = 9;
/** The same height in small cubes: everything on the flat part stands here. */
export const TURF = LEVEL * B;

/** Heights of all columns in blocks, `heights[x][z]`. */
export type Heights = readonly (readonly number[])[];

/** A flat ledge half way up the mountain, in blocks. */
export const LEDGE = { x: 9, z: 6, size: 3, height: LEVEL + 3 };

/** The pit in the front edge, in blocks. It goes down in steps from its left and its back rim. */
export const PIT = { x: 16, z: 25, width: 7, steps: 4 };

export function heightMap(): Heights {
  const peak = (x: number, z: number) => Math.max(0, 9.9 - Math.hypot((x - 5.2) * 1.02, (z - 4.6) * 1.08) * 1.22 + (hash(x, 1, z) - 0.35) * 1.7);
  return Array.from({ length: SIZE }, (_row, x) =>
    Array.from({ length: SIZE }, (_column, z) => {
      if (waterDepth(x, z)) return LEVEL;
      if (isOnLedge(x, z)) return LEDGE.height;
      return LEVEL - pitDepth(x, z) + Math.floor(peak(x, z));
    }),
  );
}

function isOnLedge(x: number, z: number): boolean {
  return x >= LEDGE.x && x < LEDGE.x + LEDGE.size && z >= LEDGE.z && z < LEDGE.z + LEDGE.size;
}

/** How many blocks have been taken out here. */
export function pitDepth(x: number, z: number): number {
  if (x < PIT.x || x >= PIT.x + PIT.width || z < PIT.z) return 0;
  return Math.min(PIT.steps, x - PIT.x + 1, z - PIT.z + 1);
}

/** How many blocks deep the lake or the stream is here, 0 on land. */
function waterDepth(x: number, z: number): number {
  const fromMiddle = Math.hypot((x - 6) / 6.4, (z - 25) / 6.6);
  if (fromMiddle < 0.62) return 3;
  if (fromMiddle < 0.86) return 2;
  if (fromMiddle < 1.03 + (hash(x, z, 4) - 0.5) * 0.12) return 1;
  return isStream(x, z) ? 1 : 0;
}

function isStream(x: number, z: number): boolean {
  if (z < 9 || z >= 20) return false;
  if (z < 12) return x === 7;
  if (z < 15) return x === 6;
  return x === (z < 18 ? 7 : 8);
}

export function terrain(model: Model, heights: Heights): void {
  const above = (x: number, z: number) => heights[x][z] - LEVEL;
  const cover = (x: number, z: number) => (above(x, z) >= 6 ? "snow" : above(x, z) >= 5 || pitDepth(x, z) ? "stone" : "grass");
  ground(model, SIZE, SIZE, (x, z) => heights[x][z], { soil: (x, z) => Math.max(0, 2 - pitDepth(x, z)), slate: 3, top: cover });
  for (let x = 0; x < SIZE; x++) {
    for (let z = 0; z < SIZE; z++) {
      if (above(x, z) >= 4 && !isOnLedge(x, z)) bareRock(model, x, z, heights[x][z], above(x, z) >= 6);
      const depth = waterDepth(x, z);
      if (depth) water(model, x, z, depth);
    }
  }
}

function bareRock(model: Model, x: number, z: number, height: number, snow: boolean): void {
  for (const y of [height - 2, height - 1]) {
    const isTop = y === height - 1;
    model.box(x * B, y * B, z * B, B, isTop ? B - 1 : B, B, snow && isTop ? "snow" : hash(x, y, z) < 0.25 ? "stone.9" : "stone");
  }
}

function water(model: Model, x: number, z: number, depth: number): void {
  model.blocks(x, LEVEL - depth, z, 1, depth, 1, null);
  model.box(x * B, (LEVEL - depth) * B, z * B, B, depth * B - 2, B, "water");
  model.blocks(x, LEVEL - depth - 1, z, 1, 1, 1, "sand");
}

export function pathsAndBridge(model: Model): void {
  const path = (fromX: number, fromZ: number, toX: number, toZ: number) =>
    model.box(Math.min(fromX, toX), TURF - 1, Math.min(fromZ, toZ), Math.abs(toX - fromX) + 5, 1, Math.abs(toZ - fromZ) + 5, "path");
  path(14 * B, 29 * B + 1, 14 * B, 17 * B);
  path(14 * B, 17 * B, 22 * B, 17 * B);
  path(22 * B, 17 * B, 22 * B, 11 * B + 2);
  path(14 * B, 23 * B, 20 * B, 23 * B);
  path(3 * B, 16 * B, 14 * B, 16 * B);
  model.box(7 * B - 2, TURF - 1, 16 * B - 1, 10, 2, 7, "wood.-8");
  for (const side of [-1, 5]) {
    model.box(7 * B - 2, TURF + 3, 16 * B + side, 10, 1, 1, "wood");
    model.box(7 * B - 2, TURF, 16 * B + side, 1, 4, 1, "wood");
    model.box(8 * B + 1, TURF, 16 * B + side, 1, 4, 1, "wood");
  }
}

/** Position in blocks, tiers, radius. */
const PINES = [
  [1, 10, 5, 6], [0, 13, 4, 5], [0, 19, 4, 5], [12, 12, 4, 5], [13, 10, 4, 5], [15, 11, 3, 4], [2, 8, 4, 5], [14, 1, 5, 6],
  [12, 3, 4, 5], [15, 4, 3, 4], [10, 1, 4, 5], [5, 11, 4, 5], [0, 5, 4, 5], [9, 12, 3, 4],
] as const;

export function trees(model: Model, heights: Heights): void {
  for (const [x, z, tiers, radius] of PINES) pine(model, x * B + 3, heights[x][z] * B, z * B + 3, { tiers, radius, trunk: 3 });
  oak(model, 14 * B, TURF, 7 * B + 3, { radius: 6, trunk: 6, crown: 7 });
  oak(model, 28 * B + 4, TURF, 21 * B, { radius: 5, trunk: 4, crown: 5 });
}
