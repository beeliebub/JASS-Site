import { hay, planks } from "../parts/blocks";
import { LAND, meadow } from "../parts/land";
import { skeleton } from "../parts/mobs";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B, type Model } from "../voxel";

/** Whack an Andrew: mannequins appear on the blocks of the arena, and all of them look the same. */
export const hammer: Scene = {
  build() {
    const model = meadow(8, 8, 6);
    const spots = [[1, 1], [3, 1], [5, 1], [1, 3], [3, 3], [5, 3], [1, 5], [3, 5], [5, 5]] as const;
    for (const [x, z] of spots) model.box(x * B, LAND - 1, z * B, B, 1, B, "straw");
    for (const [x, z] of [spots[0], spots[2], spots[4], spots[6]]) andrew(model, x * B + 4, LAND, z * B + 4);
    player(model, 6 * B + 4, LAND, 5 * B + 2, { to: "-x", arms: "up", shirt: "red" });
    return { model };
  },
};

export function andrew(model: Model, x: number, y: number, z: number): void {
  player(model, x, y, z, { shirt: "leaf.10", legs: "slate.10", hair: "wood.10" });
}

/** A target block that was hit in the middle, and a skeleton that didn't. */
export const target: Scene = {
  build() {
    const model = meadow(8, 7, 6);
    hay(model, B, LAND, 0);
    targetBlock(model, B, LAND + B, 0);
    hay(model, 3 * B, LAND, 0);
    targetBlock(model, 3 * B, LAND + B, 0);
    arrow(model, B + 4, LAND + B + 4, B);
    arrow(model, 3 * B + 6, LAND + B + 2, B);
    arrow(model, 3 * B + 2, LAND + B + 5, B);
    player(model, 2 * B, LAND, 5 * B, { to: "-z", arms: "out", tool: "bow", shirt: "red" });
    skeleton(model, 6 * B + 4, LAND, 2 * B + 4, "z");
    arrow(model, 6 * B + 5, LAND, 5 * B);
    model.blocks(0, 2, 0, 1, 1, 1, planks);
    return { model };
  },
};

function targetBlock(model: Model, x: number, y: number, z: number): void {
  const ring = (a: number, b: number) => Math.floor(Math.max(Math.abs(a - 3.5), Math.abs(b - 3.5)));
  model.box(x, y, z, B, B, B, (i, j, k) => {
    const from = k - z === 7 ? ring(i - x, j - y) : i - x === 7 ? ring(k - z, j - y) : ring(i - x, k - z);
    return from % 2 ? "white.4" : "red";
  });
}

/** It flew along -z, so the feathers point to the viewer. */
function arrow(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 1, 1, 6, "wood.20").box(x, y, z + 5, 1, 2, 2, "white");
}
