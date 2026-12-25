import type { Material } from "../inks";
import type { Model } from "../voxel";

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
