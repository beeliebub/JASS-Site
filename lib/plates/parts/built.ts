import type { Model } from "../voxel";
import { facing, type Facing } from "./people";

export type HouseLook = { width?: number; depth?: number; wall?: number; door?: number };

/** A house with a stepped gable roof. The ridge runs along x, the door is in the left face. */
export function house(model: Model, x: number, y: number, z: number, { width = 30, depth = 24, wall = 14, door = 6 }: HouseLook = {}): void {
  model.box(x, y, z, width, wall, depth, "wall");
  model.box(x, y, z, width, 2, depth, "stone");
  for (const a of [0, width - 2]) for (const b of [0, depth - 2]) model.box(x + a, y, z + b, 2, wall, 2, "wood");
  model.box(x, y + wall - 2, z, width, 2, depth, "wood");
  gableRoof(model, x, y + wall, z, width, depth);
  doorAndWindows(model, x, y, z, width, depth, door);
  chimney(model, x + 5, y + wall + 4, z + 3);
}

function gableRoof(model: Model, x: number, y: number, z: number, width: number, depth: number): void {
  for (let i = 0; i * 2 < depth / 2 + 2; i++) {
    model.box(x - 2, y + i * 2, z - 2 + i * 2, width + 4, 2, depth + 4 - i * 4, i % 2 ? "roof.7" : "roof");
  }
  for (let i = 0; i * 2 < depth / 2 - 2; i++) {
    model.box(x + width - 1, y + i * 2, z + 1 + i * 2, 3, 2, Math.max(0, depth - 2 - i * 4), "wall");
  }
}

function doorAndWindows(model: Model, x: number, y: number, z: number, width: number, depth: number, door: number): void {
  const front = z + depth - 1;
  model.box(x + door, y, front, 6, 11, 1, "wood.10");
  model.box(x + door + 1, y, front, 4, 10, 1, "wood.26");
  model.box(x + door + 4, y + 5, front + 1, 1, 1, 1, "straw");
  model.box(x + door + 11, y + 5, front, 7, 5, 1, "glass");
  model.box(x + door + 14, y + 5, front, 1, 5, 1, "wood");
  for (const along of [5, 14]) model.box(x + width - 1, y + 5, z + along, 1, 5, 6, "glass");
}

function chimney(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 4, 12, 4, "stone.10");
  model.box(x - 1, y + 11, z - 1, 6, 2, 6, "stone.4");
  model.box(x + 1, y + 12, z + 1, 2, 1, 2, "dark");
}

/** A closed chest, six cubes wide. */
export function chest(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  box(0, 0, 0, 6, 3, 4, "wood");
  box(0, 3, 0, 6, 1, 4, "dark");
  box(0, 4, 0, 6, 2, 4, "wood.-8");
  box(2, 2, 4, 2, 2, 1, "straw");
}

export function post(model: Model, x: number, y: number, z: number, height: number): void {
  model.box(x, y, z, 1, height, 1, "wood");
}

export type SignArmLook = { along?: "x" | "z"; back?: boolean; length?: number };

/** One arm of a signpost: a board with a stepped point. `back` makes it point the other way. */
export function signArm(model: Model, x: number, y: number, z: number, { along = "x", back = false, length = 11 }: SignArmLook = {}): void {
  const plank = (from: number, up: number, reach: number, height: number) => {
    const start = back ? -from - reach : from;
    if (along === "x") model.box(x + start, y + up, z, reach, height, 1, "straw");
    else model.box(x, y + up, z + start, 1, height, reach, "straw");
  };
  plank(0, 0, length, 3);
  plank(length, 1, 1, 1);
}

/** The border of a claim: a line in the turf and a marker on each corner. */
export function claimBorder(model: Model, x: number, y: number, z: number, width: number, depth: number): void {
  const line = (a: number, b: number, along: number, across: number) => model.box(a, y - 1, b, along, 1, across, "claim");
  const [endX, endZ] = [x + width - 1, z + depth - 1];
  line(x, z, width, 1);
  line(x, endZ, width, 1);
  line(x, z, 1, depth);
  line(endX, z, 1, depth);
  for (const [a, b] of [[x, z], [endX, z], [x, endZ], [endX, endZ]]) {
    model.box(a, y, b, 1, 7, 1, "wood");
    model.box(a - (a > x ? 1 : 0), y + 7, b - (b > z ? 1 : 0), 2, 2, 2, "claim");
  }
}
