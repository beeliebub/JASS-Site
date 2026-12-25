import type { Material } from "../inks";
import type { Model } from "../voxel";
import { facing, player, type Facing } from "./people";

/** The creatures of the game, in its own measurements. `x` and `z` are the middle, `y` is where they stand. */

export function villager(model: Model, x: number, y: number, z: number, to: Facing = "z", robe: Material = "wood.6"): void {
  const box = facing(model, x, y, z, to);
  box(-2, 0, -1, 4, 1, 3, "slate.30");
  box(-2, 1, -1, 4, 11, 3, robe);
  box(-1, 1, 2, 2, 7, 1, "wood.34");
  for (const side of [-4, 2]) box(side, 8, -1, 2, 4, 2, robe);
  box(-4, 8, 1, 8, 2, 2, "wood.24");
  box(-1, 8, 2, 2, 2, 1, "skin");
  box(-2, 12, -2, 4, 5, 4, "skin");
  box(-2, 15, 1, 4, 1, 1, "wood.45");
  for (const eye of [-2, 1]) box(eye, 14, 1, 1, 1, 1, "leaf.30");
  box(-1, 12, 2, 2, 3, 1, "skin.14");
}

export function zombie(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  player(model, x, y, z, { to, arms: "both", skin: "leaf", hair: "leaf.10", shirt: "diamond.24", legs: "purple.40" });
}

export function skeleton(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  for (const leg of [-2, 1]) box(leg, 0, 0, 1, 6, 1, "cloth");
  box(-2, 6, -1, 4, 6, 2, (_x, up) => ((up - y) % 2 ? "cloth.34" : "cloth"));
  box(-3, 6, 0, 1, 6, 1, "cloth");
  box(2, 10, 0, 1, 1, 6, "cloth");
  box(-2, 12, -2, 4, 4, 4, "cloth.-14");
  for (const eye of [-2, 1]) box(eye, 14, 1, 1, 1, 1, "dark");
  box(-1, 12, 1, 2, 1, 1, "dark");
  for (const [up, forward, height] of [[5, 6, 2], [7, 7, 7], [14, 6, 2]]) box(2, up, forward, 1, height, 1, "wood");
  box(2, 6, 5, 1, 9, 1, "white");
}

export function creeper(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  for (const forward of [-3, 1]) for (const side of [-2, 0]) box(side, 0, forward, 2, 3, 2, side ? "leaf.6" : "leaf");
  box(-2, 3, -1, 4, 6, 2, "leaf.-6");
  box(-2, 9, -2, 4, 4, 4, "leaf.-12");
  for (const eye of [-2, 1]) box(eye, 11, 1, 1, 1, 1, "dark");
  box(-1, 9, 1, 2, 2, 1, "dark");
}

function legs(box: ReturnType<typeof facing>, width: number, length: number, height: number, ink: Material): void {
  for (const side of [-width, width - 2]) for (const forward of [-length, length - 2]) box(side, 0, forward, 2, height, 2, ink);
}

export function pig(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  legs(box, 2, 4, 3, "pink.10");
  box(-3, 3, -4, 6, 4, 8, "pink");
  box(-2, 4, 3, 4, 4, 4, "pink.-10");
  for (const eye of [-2, 1]) box(eye, 6, 6, 1, 1, 1, "dark");
  box(-1, 5, 7, 2, 1, 1, "pink.20");
}

export function cow(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  legs(box, 3, 4, 6, "wood.34");
  box(-3, 5, -5, 6, 5, 9, "wood.30");
  box(-3, 7, -3, 6, 3, 3, "white.8");
  box(-3, 5, 1, 6, 2, 2, "white.8");
  box(-2, 8, 4, 4, 4, 3, "wood.30");
  box(-1, 8, 6, 2, 2, 1, "white.14");
  for (const eye of [-2, 1]) box(eye, 10, 6, 1, 1, 1, "dark");
  for (const horn of [-3, 2]) box(horn, 11, 5, 1, 2, 1, "cloth");
}

export function sheep(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  legs(box, 2, 4, 3, "skin");
  legs(box, 3, 4, 0, "white");
  box(-3, 3, -5, 6, 6, 9, "white");
  box(-2, 7, 3, 4, 4, 4, "skin");
  box(-2, 9, 2, 4, 3, 4, "white");
  for (const eye of [-2, 1]) box(eye, 8, 6, 1, 1, 1, "dark");
}

export function chicken(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  for (const leg of [-1, 1]) box(leg, 0, 0, 1, 2, 1, "ore");
  box(-1, 2, -2, 3, 3, 4, "white");
  for (const wing of [-2, 2]) box(wing, 2, -1, 1, 3, 3, "white.10");
  box(-1, 4, 1, 3, 4, 2, "white");
  for (const eye of [-1, 1]) box(eye, 6, 2, 1, 1, 1, "dark");
  box(-1, 5, 3, 3, 1, 1, "ore");
  box(0, 4, 3, 1, 1, 1, "red");
}
