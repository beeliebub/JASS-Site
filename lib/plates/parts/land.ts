import type { Ink, Material } from "../inks";
import { B, hash, Model } from "../voxel";

export type GroundLook = {
  /** Blocks of soil below the turf, for all of the land or for each column. */
  soil?: number | ((x: number, z: number) => number);
  /** Blocks of slate at the very bottom. */
  slate?: number;
  /** What a column of blocks is covered with. */
  top?: (x: number, z: number) => Material;
};

/** Ground of whole blocks. `heightAt` gives the height of each column in blocks; the top is a thin cover on soil on rock. */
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
      model.box(x * B, height * B - 1, z * B, B, 1, B, top(x, z));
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

/**
 * A square piece of land in the air, `size` blocks wide: turf, soil, and rock that hangs down in the middle. `x` and
 * `z` are its back corner, `top` is where one stands, all in small cubes.
 */
export function floatingLand(model: Model, x: number, top: number, z: number, size: number): void {
  for (let a = 0; a < size; a++) {
    for (let b = 0; b < size; b++) {
      const fromEdge = Math.min(a, b, size - 1 - a, size - 1 - b);
      const hangs = 1 + fromEdge * 2 + Math.round(hash(a, 4, b) * 1.6);
      for (let down = 1; down <= hangs; down++) {
        model.box(x + a * B, top - (down + 1) * B, z + b * B, B, B, B, rock(a, down, b, down > 3 ? "slate" : "stone"));
      }
    }
  }
  model.box(x, top - B, z, size * B, B, size * B, "soil");
  model.box(x, top - 1, z, size * B, 1, size * B, "grass");
}

export type PineLook = { tiers?: number; radius?: number; trunk?: number };

/** A conifer: square tiers that get narrower. */
export function pine(model: Model, x: number, y: number, z: number, { tiers = 4, radius = 6, trunk = 4 }: PineLook = {}): void {
  model.box(x - 1, y, z - 1, 2, trunk + tiers * 3, 2, "wood");
  for (let tier = 0; tier < tiers; tier++) {
    const half = Math.max(1, Math.round(radius - (tier * (radius - 1)) / tiers));
    const up = y + trunk + tier * 4;
    model.box(x - half, up, z - half, half * 2, 2, half * 2, "pine");
    model.box(x - half + 1, up + 2, z - half + 1, half * 2 - 2, 2, half * 2 - 2, "pine");
  }
  model.box(x - 1, y + trunk + tiers * 4, z - 1, 2, 2, 2, "pine");
}

export type OakLook = { radius?: number; trunk?: number; crown?: number; ink?: Ink };

/** A broad tree with a stepped crown. */
export function oak(model: Model, x: number, y: number, z: number, { radius = 8, trunk = 7, crown = 8, ink = "leaf" }: OakLook = {}): void {
  model.box(x - 1, y, z - 1, 3, trunk + 2, 3, "wood");
  const up = y + trunk;
  const [wide, narrow] = [radius * 2 - 2, radius * 2 - 4];
  model.box(x - radius + 2, up, z - radius + 1, narrow, crown, wide, ink);
  model.box(x - radius + 1, up, z - radius + 2, wide, crown, narrow, ink);
  model.box(x - radius + 4, up + crown, z - radius + 3, wide - 6, 3, narrow - 2, ink);
  model.box(x - radius + 3, up + crown, z - radius + 4, narrow - 2, 3, wide - 6, ink);
}
