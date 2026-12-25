import type { Ink } from "../inks";
import { hash, type Model } from "../voxel";
import { goose } from "./things";

export type StallLook = {
  width?: number;
  /** From the back posts to the front of the counter. */
  depth?: number;
  /** The color of every other stripe. */
  cloth?: Ink;
  /** One box on the counter for each. */
  goods?: readonly Ink[];
};

/** A market stall: a counter with boxes, and striped cloth above whoever sells there. Its front looks along z. */
export function stall(model: Model, x: number, y: number, z: number, { width = 24, depth = 23, cloth = "red", goods = ["red", "ore"] }: StallLook = {}): void {
  const counter = depth - 9;
  for (const a of [0, width - 2]) for (const [b, height] of [[0, 27], [counter - 2, 22]]) model.box(x + a, y, z + b, 2, height, 2, "wood");
  awning(model, x - 2, y + 21, z - 1, width + 4, counter, cloth);
  model.box(x, y, z + counter, width, 7, 9, "wood.4");
  for (let seam = 5; seam < width; seam += 6) model.box(x + seam, y, z + depth - 1, 1, 7, 1, "wood.26");
  model.box(x - 1, y + 7, z + counter - 1, width + 2, 1, 11, "wood.-14");
  goods.forEach((ink, i) => boxOfFruit(model, x + 1 + i * 9, y + 8, z + counter + 1, ink));
}

/** Striped cloth, lower at the front, with a fringe. */
function awning(model: Model, x: number, y: number, z: number, width: number, depth: number, cloth: Ink): void {
  const stripe = (i: number) => (Math.floor((i - x) / 5) % 2 ? "white" : cloth);
  const steps = Math.ceil(depth / 3);
  for (let step = 0; step < steps; step++) model.box(x, y + 6 - step, z + step * 3, width, 1, 3, stripe);
  const front = z + steps * 3 - 1;
  model.box(x, y - 1, front, width, 8 - steps, 1, (i, j) => (j < y && (i - x) % 5 === 4 ? null : stripe(i)));
}

function boxOfFruit(model: Model, x: number, y: number, z: number, ink: Ink): void {
  model.box(x, y, z, 8, 2, 7, "wood.16");
  model.box(x + 1, y + 1, z + 1, 6, 1, 5, ink);
  for (let i = 0; i < 6; i += 2) for (let j = 0; j < 5; j += 2) if (hash(x, i, j) > 0.2) model.box(x + 1 + i, y + 2, z + 1 + j, 1, 1, 1, ink);
}

/** On its way along x, with something it hasn't paid for. */
export function gooseWithLoaf(model: Model, x: number, y: number, z: number): void {
  goose(model, x, y, z, "x");
  model.box(x + 10, y + 9, z - 2, 2, 2, 9, "sand.-10");
}
