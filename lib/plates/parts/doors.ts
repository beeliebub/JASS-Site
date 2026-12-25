import type { Model } from "../voxel";
import { facing } from "./people";

/** A frame that looks along x, with nothing but bright sky inside. The leaf stands open at its far side. */
export function door(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 2, 19, 13, "wall");
  model.box(x, y, z + 2, 2, 17, 9, "water.-34");
  model.box(x + 2, y, z + 1, 9, 16, 1, "roof");
  model.box(x + 9, y + 7, z + 2, 1, 1, 1, "straw");
  model.box(x + 2, y - 1, z + 1, 6, 1, 11, "stone");
}

/** What is still to be seen of somebody who is walking in. */
export function backHalf(model: Model, x: number, y: number, z: number): void {
  const box = facing(model, x, y, z, "x");
  box(1, 3, 0, 3, 5, 1, "cloth");
  box(1, 0, 0, 1, 4, 1, "pine");
  box(3, 1, 1, 1, 3, 1, "pine");
  box(3, 0, 2, 1, 2, 2, "pine");
  box(1, 4, 1, 3, 4, 2, "wood");
  box(0, 4, 0, 1, 4, 1, "cloth");
  box(1, 8, 0, 3, 2, 1, "skin");
  box(0, 10, 0, 5, 1, 2, "straw");
  box(1, 11, 0, 3, 2, 1, "straw");
}

/** And what has already arrived. */
export function frontHalf(model: Model, x: number, y: number, z: number): void {
  const box = facing(model, x, y, z, "x");
  box(1, 3, 0, 3, 5, 2, "cloth");
  box(1, 0, 2, 1, 4, 2, "pine");
  box(1, 8, 0, 3, 2, 2, "skin");
  box(0, 10, 0, 5, 1, 3, "straw");
  box(1, 11, 0, 3, 2, 2, "straw");
  box(0, 6, 0, 1, 2, 5, "cloth");
  box(0, 6, 5, 1, 2, 1, "skin");
}
