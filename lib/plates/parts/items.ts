import type { Material } from "../inks";
import type { Model } from "../voxel";
import { sprite } from "./blocks";
import { facing } from "./people";

/** An amethyst shard: what a gem looks like on the server. */
export function gem(model: Model, x: number, y: number, z: number): void {
  model.box(x + 1, y, z, 1, 1, 1, "purple.20").box(x, y + 1, z, 3, 3, 1, "purple").box(x + 1, y + 4, z, 2, 1, 1, "purple.-30").box(x, y + 3, z, 1, 1, 1, "purple.-40");
}

/** A block or a find that lies on the ground or flies: small, as the game shows it. */
export function drop(model: Model, x: number, y: number, z: number, ink: Material, size = 3): void {
  model.box(x, y, z, size, size, size, ink);
}

/** A map with a coast and a red cross, held so that the viewer can read it. */
export function treasureMap(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 9, 9, 1, "sand");
  model.box(x + 1, y + 1, z, 7, 7, 1, "sand.14").box(x + 1, y + 1, z, 3, 7, 1, "water").box(x + 1, y + 6, z, 5, 2, 1, "water");
  for (const [a, b] of [[4, 2], [6, 2], [5, 3], [4, 4], [6, 4]]) model.box(x + a, y + b, z, 1, 1, 1, "red");
}

/** An arrow, seven cubes long. It flies to where `to` looks, with its feathers behind it. */
export function arrow(model: Model, x: number, y: number, z: number, to: "x" | "-z"): void {
  const box = facing(model, x, y, z, to);
  box(0, 0, 0, 1, 1, 7, "wood");
  box(0, 0, 6, 1, 1, 1, "iron.10");
  box(0, -1, 0, 1, 3, 2, "white");
}

/** What hangs in frames. */
export const PICTURES = {
  sword: sprite(["...d", "..d.", "sd..", "ws.."], { d: "diamond", s: "slate.-10", w: "plank" }),
  pick: sprite([".ii.", "..wi", ".w.i", "w..."], { i: "iron.-20", w: "plank" }),
  apple: sprite(["..w.", "rrrr", "rrrr", ".rr."], { r: "red", w: "plank" }),
  shard: sprite(["...p", ".ppp", ".pp.", "pp.."], { p: "purple.-20" }),
  diamond: sprite([".dd.", "dddd", "dddd", ".dd."], { d: "diamond" }),
  wheat: sprite(["..ss", ".sss", ".ss.", "s..."], { s: "straw" }),
  emerald: sprite([".gg.", "gggg", "gggg", ".gg."], { g: "leaf.-24" }),
  book: sprite(["rrr.", "rrrw", "rrrw", ".www"], { r: "red", w: "paper" }),
};
