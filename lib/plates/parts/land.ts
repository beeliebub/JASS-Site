import type { Ink, Material } from "../inks";
import { B, hash, Model, type Paint } from "../voxel";
import { log } from "./blocks";

export type GroundLook = {
  /** Blocks of soil below the turf, for all of the land or for each column. */
  soil?: number | ((x: number, z: number) => number);
  /** Blocks of slate at the very bottom. */
  slate?: number;
  /** What a column of blocks is covered with. */
  top?: (x: number, z: number) => Material;
};

/** Ground of whole blocks. `heightAt` gives the height of each column in blocks. The turf hangs over the soil in uneven tufts. */
export function ground(model: Model, width: number, depth: number, heightAt: (x: number, z: number) => number, { soil = 2, slate = 0, top = () => "grass" }: GroundLook = {}): void {
  for (let x = 0; x < width; x++) {
    for (let z = 0; z < depth; z++) {
      const height = heightAt(x, z);
      if (height <= 0) continue;
      const rockLine = slate + (hash(x, 5, z) < 0.3 ? 1 : 0);
      const rockTop = height - (typeof soil === "number" ? soil : soil(x, z));
      for (let y = 0; y < height; y++) {
        model.blocks(x, y, z, 1, 1, 1, y >= rockTop ? "soil" : rock(x, y, z, y < rockLine ? "slate" : "stone"));
      }
      const cover = top(x, z);
      model.box(x * B, height * B - 1, z * B, B, 1, B, cover);
      if (cover === "grass" || cover === "snow") model.box(x * B, height * B - 2, z * B, B, 1, B, (i, _j, k) => (hash(i, 2, k) < 0.55 ? cover : "soil"));
    }
  }
}

/** Some blocks of rock are a little darker or lighter than the rest. */
function rock(x: number, y: number, z: number, ink: "slate" | "stone"): Material {
  const chance = hash(x, y, z);
  if (chance < 0.13) return `${ink}.8`;
  if (chance > 1 - 0.12) return `${ink}.-9`;
  return ink;
}

/** The piece of land that carries most drawings. All sizes in blocks. */
export function slab(width: number, depth: number, height: number, heightAt: (x: number, z: number) => number, look?: GroundLook): Model {
  const model = new Model(width, height, depth);
  ground(model, width, depth, heightAt, look);
  return model;
}

/** Flat land, two blocks thick. Everything on it stands at this height. */
export const LAND = 2 * B;

export function meadow(width: number, depth: number, height: number, top?: GroundLook["top"]): Model {
  return slab(width, depth, height, () => 2, { soil: 1, top });
}

export type TreeLook = { trunk?: number; leaves?: Ink };

/** An oak: a trunk of whole blocks, two wide layers of leaves, and two small ones. `x` and `z` are its block. */
export function oak(model: Model, x: number, y: number, z: number, { trunk = 2, leaves = "leaf" }: TreeLook = {}): void {
  const foliage = leavesOf(leaves);
  log(model, x * B, y, z * B, (trunk + 2) * B);
  for (let up = 0; up < 4; up++) {
    const reach = up < 2 ? 2 : 1;
    for (let a = -reach; a <= reach; a++) {
      for (let b = -reach; b <= reach; b++) {
        const corner = Math.abs(a) === reach && Math.abs(b) === reach;
        if (corner && (up === 3 || hash(x + a, up, z + b) < 0.6)) continue;
        if (up < 2 && !a && !b) continue;
        model.box((x + a) * B, y + (trunk + up) * B, (z + b) * B, B, B, B, foliage);
      }
    }
  }
}

/** How far the leaves of a spruce reach in each layer, from the lowest up. */
const SPRUCES = { small: [1, 1, 0], middle: [2, 1, 1, 0], tall: [2, 1, 2, 1, 1, 0] } as const;

/** A spruce: rings of leaves, wide and slim by turns, on a trunk that shows for one block. */
export function spruce(model: Model, x: number, y: number, z: number, size: keyof typeof SPRUCES = "tall"): void {
  const foliage = leavesOf("pine");
  model.box(x * B, y, z * B, B, B, B, "wood.24");
  SPRUCES[size].forEach((reach, up) => {
    for (let a = -reach; a <= reach; a++) {
      for (let b = -reach; b <= reach; b++) {
        if (reach && Math.abs(a) === reach && Math.abs(b) === reach) continue;
        model.box((x + a) * B, y + (1 + up) * B, (z + b) * B, B, B, B, foliage);
      }
    }
  });
}

/** Leaves are never one flat color. */
function leavesOf(ink: Ink): Paint {
  const inks = [ink, `${ink}.12`, `${ink}.-9`, ink] as const;
  return (x, y, z) => inks[Math.floor(hash(x >> 1, y >> 1, z >> 1, 6) * 4)];
}

/** Short grass and flowers, each in the middle of its block. */
export function flower(model: Model, x: number, y: number, z: number, ink: Material): void {
  model.box(x * B + 4, y, z * B + 4, 1, 3, 1, "leaf").box(x * B + 3, y + 3, z * B + 3, 2, 2, 2, ink);
}

export function shortGrass(model: Model, x: number, y: number, z: number): void {
  const blades = [[1, 4, 2], [2, 2, 4], [2, 6, 3], [3, 4, 5], [4, 1, 3], [4, 6, 4], [5, 3, 5], [5, 5, 3], [6, 2, 2], [6, 6, 2]];
  for (const [a, b, height] of blades) model.box(x * B + a, y, z * B + b, 1, height, 1, "grass.16").box(x * B + a, y + height - 1, z * B + b, 1, 1, 1, "grass.-6");
}

/** Farmland in rows. `growth` goes from 0 for bare soil to 1 for ripe wheat. */
export function wheat(model: Model, x: number, y: number, z: number, growth: number): void {
  model.box(x * B, y - 1, z * B, B, 1, B, (i) => (i % 2 ? "soil.40" : "soil.26"));
  if (growth <= 0) return;
  const height = 1 + Math.round(growth * 5);
  for (let a = 1; a < B; a += 2) {
    for (let b = 1; b < B; b += 2) {
      const tall = height - (hash(x * B + a, 1, z * B + b) < 0.4 ? 1 : 0);
      model.box(x * B + a, y, z * B + b, 1, tall, 1, growth > 0.8 ? "straw.14" : "leaf.-8");
      if (growth > 0.8) model.box(x * B + a, y + tall, z * B + b, 1, 1, 1, "straw");
    }
  }
}

/** A square piece of land in the air, `size` blocks wide, and rock that hangs down in the middle. `x` and `z` in blocks, `top` in cubes. */
export function floatingLand(model: Model, x: number, top: number, z: number, size: number): void {
  for (let a = 0; a < size; a++) {
    for (let b = 0; b < size; b++) {
      const fromEdge = Math.min(a, b, size - 1 - a, size - 1 - b);
      const hangs = 1 + fromEdge * 2 + Math.round(hash(a, 4, b) * 1.6);
      for (let down = 1; down <= hangs; down++) model.box((x + a) * B, top - (down + 1) * B, (z + b) * B, B, B, B, rock(a, down, b, "stone"));
    }
  }
  turfBlock(model, x, top - B, z, size, size);
}

/** Blocks of grass, `y` is their lower edge in cubes. */
export function turfBlock(model: Model, x: number, y: number, z: number, width = 1, depth = 1): void {
  model.box(x * B, y, z * B, width * B, B, depth * B, (i, j, k) => (j - y === 7 || (j - y === 6 && hash(i, 2, k) < 0.55) ? "grass" : "soil"));
}
