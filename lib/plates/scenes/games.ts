import { hay, onFace } from "../parts/blocks";
import { arrow } from "../parts/items";
import { flower, LAND, meadow, shortGrass } from "../parts/land";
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

/** Targets that were hit, and a skeleton that shoots back. */
export const target: Scene = {
  build() {
    const model = meadow(8, 7, 6);
    for (const x of [1, 3]) {
      hay(model, x * B, LAND, 0);
      targetBlock(model, x * B, LAND + B, 0);
    }
    for (const [x, y] of [[B + 4, B + 4], [3 * B + 6, B + 3], [3 * B + 2, B + 6]]) arrow(model, x, LAND + y, 2 * B - 2, "-z");
    skeleton(model, B + 4, LAND, 4 * B + 4, "x");
    arrow(model, 4 * B - 2, LAND + 10, 4 * B + 6, "x");
    player(model, 6 * B + 4, LAND, 4 * B + 4, { to: "-x", arms: "out", tool: "bow", shirt: "red" });
    shortGrass(model, 6, LAND, 1);
    flower(model, 4, LAND, 6, "straw");
    return { model };
  },
};

function targetBlock(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (i, j, k) => {
    const [across, up] = onFace(i - x, j - y, k - z);
    return Math.floor(Math.max(Math.abs(across - 3.5), Math.abs(up - 3.5))) % 2 ? "white.4" : "red";
  });
}
