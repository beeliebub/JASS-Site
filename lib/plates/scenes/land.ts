import type { Material } from "../inks";
import { bed, campfire, chest, cobble, craftingTable, fence, furnace, lantern, oakDoor, planks, sign, stoneBricks, torch } from "../parts/blocks";
import { flower, LAND, meadow, oak, shortGrass, slab } from "../parts/land";
import { creeper } from "../parts/mobs";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B, type Model } from "../voxel";

/** A small house of planks and logs under a roof of stairs. Its door looks along z. All in blocks but `y`. */
export function house(model: Model, x: number, y: number, z: number, width: number, depth: number, { door = 1, roof = "wood.8" as Material } = {}): void {
  model.box(x * B, y, z * B, width * B, 3 * B, depth * B, planks);
  model.box(x * B, y, z * B, width * B, B, depth * B, cobble);
  for (const a of [0, width - 1]) for (const b of [0, depth - 1]) model.box((x + a) * B, y, (z + b) * B, B, 3 * B, B, (i, _j, k) => ((i + k) % 3 ? "wood.20" : "wood.34"));
  const front = (z + depth) * B - 1;
  model.box((x + door) * B, y, front - 1, B, 2 * B, 2, null);
  oakDoor(model, (x + door) * B, y, front - 1, "x");
  if (width > 4) model.box((x + door + 2) * B, y + B, front, B, B, 1, "glass");
  for (let b = 1; b < depth - 1; b += 2) model.box((x + width) * B - 1, y + B, (z + b) * B, 1, B, B, "glass");
  for (let step = 0; step <= depth; step++) {
    const from = z * B - 4 + step * 4;
    const reach = depth * B + 8 - step * 8;
    if (reach <= 0) break;
    model.box(x * B - 3, y + 3 * B + step * 4, from, width * B + 6, 4, reach, step % 2 ? roof : `${roof.split(".")[0]}.16` as Material);
    if (reach > 8) model.box((x + width) * B, y + 3 * B + step * 4, from + 4, 3, 4, reach - 8, "plank");
  }
}

/** Claimed land: a house behind its fence, and a creeper that stays outside. */
export const shield: Scene = {
  build() {
    const model = meadow(9, 9, 9, (x, z) => (x === 2 && z > 4 ? "path" : "grass"));
    fence(model, 0, LAND, 0, "x", 8);
    fence(model, 0, LAND, 0, "z", 8);
    house(model, 1, LAND, 1, 5, 4);
    fence(model, 7 * B, LAND, 0, "z", 8);
    fence(model, 0, LAND, 7 * B, "x", 2);
    fence(model, 3 * B, LAND, 7 * B, "x", 5);
    chest(model, 5 * B, LAND, 5 * B + 2);
    player(model, 4 * B, LAND, 6 * B, { arms: "up", shirt: "red" });
    creeper(model, 6 * B, LAND, 8 * B + 4, "z");
    flower(model, 1, LAND, 6, "red");
    return { model };
  },
};

/** What is not allowed: a tunnel under somebody's fence, to get at their chest. */
export const border: Scene = {
  build() {
    const model = slab(9, 6, 8, () => 5, { soil: 1 });
    const top = 5 * B;
    fence(model, 3 * B, top, 0, "z", 6);
    chest(model, 6 * B, top, 4 * B + 1);
    chest(model, 6 * B, top, 2 * B);
    model.blocks(1, 1, 5, 1, 4, 1, null);
    model.blocks(1, 1, 5, 7, 2, 1, null);
    model.blocks(4, 1, 5, 3, 3, 1, null);
    model.blocks(5, 1, 4, 1, 3, 1, null);
    torch(model, 3 * B, B, 5 * B + 1);
    player(model, 5 * B + 3, B, 5 * B + 4, { to: "-z", arms: "out", tool: "pick", shirt: "purple" });
    player(model, 7 * B + 4, top, 3 * B, { arms: "down", shirt: "red" });
    for (const [x, y, z] of [[0, 0, 4], [1, 0, 3], [0, 0, 3], [0, 1, 3]]) model.box(x * B, top + y * B, z * B, B, B, B, cobble);
    flower(model, 4, top, 1, "red");
    return { model };
  },
};

/** Where everybody arrives: a square of stone bricks, a bell, and signs that lead on. */
export const spawn: Scene = {
  build() {
    const model = meadow(7, 7, 8, (x, z) => (x === 3 || z === 3 ? "path" : "grass"));
    model.box(B, LAND - 1, B, 5 * B, 1, 5 * B, (x, _y, z) => ((x % 4 === 0 || z % 4 === 0) ? "stone.16" : "stone"));
    bellTower(model, 2, LAND, 2);
    sign(model, 5 * B, LAND, 2 * B, "z", 2);
    sign(model, B, LAND, 5 * B, "z", 2);
    for (const [x, z] of [[0, 6], [6, 0]]) {
      model.box(x * B + 3, LAND, z * B + 3, 2, 2 * B, 2, "plank.6");
      lantern(model, x * B + 3, LAND + 2 * B, z * B + 3);
    }
    player(model, 4 * B, LAND, 5 * B + 4, { arms: "up", shirt: "red" });
    player(model, 5 * B + 4, LAND, 4 * B, { walks: true, shirt: "leaf" });
    flower(model, 0, LAND, 0, "red");
    flower(model, 6, LAND, 6, "straw");
    return { model };
  },
};

/** The bell of a village between two posts. */
export function bellTower(model: Model, x: number, y: number, z: number): void {
  model.box(x * B, y, z * B, 3 * B, 4, 3 * B, stoneBricks);
  for (const side of [0, 2]) model.box((x + side) * B + 2, y + 4, (z + 1) * B + 2, 4, 3 * B, 4, "wood.20");
  model.box(x * B + 2, y + 3 * B, (z + 1) * B + 2, 3 * B - 4, 4, 4, "wood.10");
  model.box((x + 1) * B + 1, y + 2 * B - 1, (z + 1) * B + 1, 6, 1, 6, "straw.12").box((x + 1) * B + 2, y + 2 * B, (z + 1) * B + 2, 4, 6, 4, "straw").box((x + 1) * B + 3, y + 2 * B + 6, (z + 1) * B + 3, 2, 2, 2, "slate");
}

/** The first evening: a fire, a bed, a chest, and what else somebody needs. */
export const camp: Scene = {
  build() {
    const model = meadow(8, 8, 8);
    oak(model, 2, LAND, 2, { trunk: 2 });
    craftingTable(model, 5 * B, LAND, 0);
    furnace(model, 6 * B, LAND, 0);
    chest(model, 7 * B, LAND, 1);
    bed(model, 0, LAND, 5 * B, "z");
    campfire(model, 4 * B, LAND, 4 * B);
    model.box(2 * B, LAND, 6 * B + 4, 2 * B, B - 2, B - 2, "wood.20").box(2 * B, LAND, 6 * B + 4, 1, B - 2, B - 2, "plank");
    player(model, 3 * B + 2, LAND + 6, 7 * B - 2, { to: "x", sits: true, shirt: "leaf" });
    player(model, 6 * B + 4, LAND, 4 * B, { arms: "up", shirt: "red" });
    shortGrass(model, 6, LAND, 6);
    flower(model, 4, LAND, 7, "red");
    return { model };
  },
};
