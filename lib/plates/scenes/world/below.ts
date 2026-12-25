import type { Ink } from "../../inks";
import { B, type Model } from "../../voxel";
import { SIZE } from "./land";

/** What the two cut faces of the land show: a gallery on the right, and on the left what lies below the lake. */
export function cutaway(model: Model): void {
  gallery(model);
  lockedChamber(model);
  veins(model);
}

/** A tunnel three blocks high. Its digger is at the face, and the drops are on their way to somebody else's pack. */
function gallery(model: Model): void {
  model.blocks(28, 2, 6, 2, 3, 17, null);
  for (const [y, z] of [[2, 9], [2, 12], [3, 11], [2, 15], [2, 20], [3, 21], [2, 7]]) model.blocks(27, y, z, 1, 1, 1, "ore");
  const x = (SIZE - 1) * B;
  model.blocks(28, 2, 6, 2, 1, 1, "stone.8");
  model.blocks(28, 3, 6, 1, 1, 1, "stone.8");
  digger(model, x + 1, 2 * B, 8 * B + 2, "cloth", 4);
  model.box(x + 2, 2 * B + 1, 7 * B + 2, 1, 9, 1, "wood");
  model.box(x + 2, 3 * B + 3, 6 * B + 5, 1, 1, 7, "iron");
  for (const [z, y, ink] of [[68, 19, "ore"], [79, 22, "stone"], [90, 22, "ore"], [100, 21, "stone"]] as const) model.box(x, y, z, 4, 4, 4, ink);
  digger(model, x + 1, 2 * B, 18 * B + 4, "water", 3);
  for (const z of [7 * B + 1, 13 * B, 22 * B + 3]) model.box(x + 4, 2 * B, z, 2, 3 * B, 2, "wood");
  model.box(x + 4, 5 * B - 2, 7 * B, 2, 2, 16 * B - 1, "wood");
}

/** Seen from the side, reaching along the gallery. */
function digger(model: Model, x: number, y: number, z: number, shirt: Ink, reach: number): void {
  model.box(x, y, z, 2, 4, 1, "pine");
  model.box(x, y, z + 2, 2, 4, 1, "pine");
  model.box(x, y + 4, z - 1, 2, 4, 5, shirt);
  model.box(x, y + 6, z - 1 - reach, 2, 1, reach, shirt);
  model.box(x, y + 8, z, 2, 2, 3, "skin");
  model.box(x - 1, y + 10, z - 1, 4, 1, 5, "straw");
  model.box(x, y + 11, z, 2, 2, 3, "straw");
}

/** A chamber that nobody has opened yet. */
function lockedChamber(model: Model): void {
  model.blocks(2, 1, 29, 6, 3, 1, null);
  const isSeam = (x: number, y: number) => y % 3 === 0 || (x + (Math.floor(y / 3) % 2) * 3) % 6 === 0;
  model.blocks(2, 1, 28, 6, 3, 1, (x, y) => (isSeam(x, y) ? "slate.26" : "stone.16"));
  model.blocks(2, 0, 29, 6, 1, 1, "stone.22");
  model.box(4 * B + 1, B, 28 * B + 5, 10, 12, 1, "slate.10");
  model.box(4 * B + 3, B, 29 * B, 6, 10, 1, "wood.8");
  model.box(4 * B + 5, B + 5, 29 * B + 1, 2, 2, 1, "straw");
}

function veins(model: Model): void {
  for (const [x, y, width] of [[10, 0, 8], [11, 1, 5], [12, 2, 2]]) model.blocks(x, y, 29, width, 1, 1, "lava");
  for (const [x, y] of [[10, 4], [11, 4], [11, 5], [25, 4], [26, 4], [26, 3], [27, 6], [20, 1], [21, 1]]) model.blocks(x, y, 29, 1, 1, 1, "ore");
  for (const [z, y] of [[25, 3], [26, 3], [26, 4], [3, 5], [4, 5], [2, 1], [17, 0], [18, 0], [12, 6]]) model.blocks(29, y, z, 1, 1, 1, "ore");
}
