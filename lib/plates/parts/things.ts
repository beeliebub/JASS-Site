import type { Ink, Material } from "../inks";
import { B, type Model, type Point } from "../voxel";
import { facing, type Facing } from "./people";

type DiscPaint = Material | ((fromMiddle: number, across: number, up: number) => Material | null);

/**
 * A round slice with a stepped edge, twice `radius` wide. `axis` is the direction it faces: "z" stands upright and
 * looks to the lower left, "y" lies flat. `middle` is the corner at the center of its back or lower side. A function as
 * `paint` gets the distance from the middle and the place on the slice.
 */
export function disc(model: Model, middle: Point, radius: number, thickness: number, axis: "x" | "y" | "z", paint: DiscPaint): void {
  const [x, y, z] = middle;
  for (let a = -radius; a < radius; a++) {
    for (let b = -radius; b < radius; b++) {
      const fromMiddle = Math.hypot(a + 0.5, b + 0.5);
      if (fromMiddle > radius) continue;
      const material = typeof paint === "function" ? paint(fromMiddle, a + 0.5, b + 0.5) : paint;
      if (axis === "x") model.box(x, y + b, z + a, thickness, 1, 1, material);
      if (axis === "y") model.box(x + a, y, z + b, 1, thickness, 1, material);
      if (axis === "z") model.box(x + a, y + b, z, 1, 1, thickness, material);
    }
  }
}

/** An upright barrel with two hoops. */
export function barrel(model: Model, x: number, y: number, z: number, radius = 4, height = 11): void {
  disc(model, [x, y, z], radius, height, "y", "wood");
  for (const up of [2, height - 3]) disc(model, [x, y + up, z], radius, 1, "y", "iron.10");
  disc(model, [x, y + height - 1, z], radius, 1, "y", (fromMiddle) => (fromMiddle > radius - 1 ? "wood.-10" : "wood.16"));
}

export type FenceLook = { along: "x" | "z"; length: number; height?: number };

/** Posts and two rails. */
export function fence(model: Model, x: number, y: number, z: number, { along, length, height = 6 }: FenceLook): void {
  const box = (from: number, up: number, reach: number, thickness: number) =>
    along === "x" ? model.box(x + from, y + up, z, reach, thickness, 1, "wood") : model.box(x, y + up, z + from, 1, thickness, reach, "wood");
  for (let post = 0; post < length; post += B) box(post, 0, 1, height);
  box(length - 1, 0, 1, height);
  box(0, height - 2, length, 1);
  box(0, height - 4, length, 1);
}

/** A cut stone, four cubes wide and six high. */
export function gem(model: Model, x: number, y: number, z: number, ink: Ink): void {
  model.box(x + 1, y, z + 1, 2, 6, 2, ink);
  model.box(x, y + 2, z, 4, 3, 4, ink);
  model.box(x + 1, y + 2, z + 3, 1, 2, 1, `${ink}.-30`);
}

/** A goose, about as tall as somebody's chest. */
export function goose(model: Model, x: number, y: number, z: number, to: Facing = "z"): void {
  const box = facing(model, x, y, z, to);
  box(1, 0, 3, 1, 2, 1, "ore");
  box(3, 0, 3, 1, 2, 1, "ore");
  box(0, 2, 0, 5, 4, 7, "white");
  box(1, 3, -2, 3, 2, 2, "white");
  box(1, 5, 5, 3, 7, 2, "white");
  box(1, 10, 5, 3, 3, 4, "white");
  box(1, 10, 9, 3, 1, 2, "ore");
  for (const side of [0, 3]) box(1 + (side ? 2 : 0), 12, 7, 1, 1, 1, "dark");
}

/** A heap of earth or rock, `size` cubes wide: three lumps, each smaller than the one below and a little off its middle. */
export function heap(model: Model, x: number, y: number, z: number, size: number, ink: Material): void {
  const [middle, tip] = [Math.round(size * 0.64), Math.round(size * 0.3)];
  model.box(x, y, z + 1, size, 2, size - 2, ink);
  model.box(x + 1, y, z, size - 2, 2, size, ink);
  model.box(x + 2, y + 2, z + 1, middle, 2, middle, ink);
  model.box(x + 3, y + 4, z + 3, tip, 1, tip, ink);
}

/** A ladder against something behind it. */
export function ladder(model: Model, x: number, y: number, z: number, height: number, along: "x" | "z" = "x"): void {
  const box = (across: number, up: number, width: number, rise: number) =>
    along === "x" ? model.box(x + across, y + up, z, width, rise, 1, "wood") : model.box(x, y + up, z + across, 1, rise, width, "wood");
  for (let up = 1; up < height; up += 3) box(0, up, 5, 1);
  box(0, 0, 1, height);
  box(4, 0, 1, height);
}
