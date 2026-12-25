import type { Model } from "../voxel";

/** A mannequin that shows `height` cubes of itself. They all wear the same red bow tie. */
function andrew(model: Model, x: number, y: number, z: number, height: number, armsUp = false): void {
  const top = y + height;
  model.box(x, top - 6, z, 5, 6, 4, "wall");
  for (const eye of [1, 3]) model.box(x + eye, top - 4, z + 3, 1, 1, 1, "dark");
  if (height < 10) return;
  model.box(x, y, z, 5, height - 6, 3, "wall.8");
  model.box(x, top - 7, z + 3, 5, 1, 1, "red");
  model.box(x + 2, top - 7, z + 3, 1, 1, 1, "red.20");
  if (!armsUp) return;
  model.box(x - 3, top - 9, z + 1, 11, 2, 2, "wall.8");
  for (const arm of [-3, 7]) model.box(x + arm, top - 9, z + 1, 1, 9, 2, "wall.8");
}

/** Cuts a square hole into a box that stands on `y`. With a `height`, somebody looks out of it. */
export function andrewInHole(model: Model, x: number, y: number, z: number, size: number, height: number, armsUp = false): void {
  model.box(x, y, z, size, 8, size, null);
  model.box(x, y - 1, z, size, 1, size, "soil.30");
  const margin = Math.floor((size - 5) / 2);
  if (height) andrew(model, x + margin, y, z + margin, height, armsUp);
}
