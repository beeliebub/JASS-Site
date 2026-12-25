import {
  bed, boat, bookshelf, campfire, chest, craftingTable, enchantingTable, fence, furnace, hay, lantern, lectern, melon, minecart, netherPortal,
  ore, planks, pumpkin, rails, sign, stoneBricks,
} from "../../parts/blocks";
import { gem } from "../../parts/items";
import { floatingLand, oak, wheat } from "../../parts/land";
import { chicken, cow, creeper, pig, sheep, villager } from "../../parts/mobs";
import { player } from "../../parts/people";
import { B, type Model } from "../../voxel";
import { stall } from "../economy";
import { andrew } from "../games";
import { bellTower, house } from "../land";
import { lamp, lever } from "../notices";
import { type Heights, LEDGE, LEVEL, PIT, pitDepth, TURF } from "./land";

/** The square in the middle, with an enchanting table between its bookshelves. */
export function enchantingSquare(model: Model): void {
  model.box(13 * B, TURF - 1, 15 * B, 5 * B, 1, 5 * B, stoneBricks);
  for (const up of [0, 1]) for (let i = 0; i < 5; i++) {
    bookshelf(model, (13 + i) * B, TURF + up * B, 14 * B);
    if (i < 4) bookshelf(model, 12 * B, TURF + up * B, (15 + i) * B);
  }
  enchantingTable(model, 15 * B, TURF, 16 * B);
  player(model, 16 * B + 4, TURF, 18 * B + 4, { arms: "out", shirt: "red" });
  gem(model, 16 * B + 5, TURF + 11, 19 * B + 1);
}

/** The path ends at a portal, and up on the mountain somebody has made a fire. */
export function portalAndLedge(model: Model): void {
  netherPortal(model, B, TURF, 14 * B + 4, "z");
  player(model, 4 * B, TURF, 16 * B + 4, { to: "x", walks: true, shirt: "purple" });
  const y = LEDGE.height * B;
  campfire(model, (LEDGE.x + 1) * B, y, (LEDGE.z + 1) * B);
  player(model, (LEDGE.x + 2) * B + 4, y, (LEDGE.z + 1) * B, { shirt: "leaf" });
}

export function bellAndSigns(model: Model): void {
  bellTower(model, 17, TURF, 20);
  sign(model, 20 * B, TURF, 22 * B, "z");
  lantern(model, 16 * B + 3, TURF + B, 20 * B + 3);
  model.box(16 * B + 3, TURF, 20 * B + 3, 2, B, 2, "plank.6");
}

/** A claim with its house and its field, and a creeper that is not getting in. */
export function homestead(model: Model): void {
  fence(model, 17 * B, TURF, B, "x", 12);
  fence(model, 17 * B, TURF, B, "z", 10);
  fence(model, 28 * B, TURF, B, "z", 10);
  fence(model, 17 * B, TURF, 10 * B, "x", 5);
  fence(model, 23 * B, TURF, 10 * B, "x", 6);
  house(model, 18, TURF, 2, 5, 4);
  chest(model, 22 * B, TURF, 7 * B);
  player(model, 20 * B, TURF, 8 * B, { arms: "up", shirt: "red" });
  for (let x = 24; x < 27; x++) for (let z = 3; z < 9; z++) wheat(model, x, TURF, z, z < 5 ? 1 : z < 7 ? 0.5 : 0);
  model.box(27 * B, TURF - 1, 3 * B, B, 1, 6 * B, "water");
  player(model, 25 * B + 4, TURF, 9 * B + 3, { to: "-z", arms: "out", tool: "hoe", metal: "diamond", shirt: "leaf" });
  hay(model, 24 * B, TURF, 2 * B);
  creeper(model, 16 * B, TURF, 8 * B, "x");
}

/** What a claim allows and what not: a lamp and a lever for each. */
export function lampsAndLevers(model: Model): void {
  const [x, z] = [25, 20];
  model.box(x * B, TURF, z * B, 3 * B, 2 * B, B, stoneBricks);
  [true, true, false].forEach((on, i) => {
    lamp(model, (x + i) * B, TURF + B, z * B, on);
    lever(model, (x + i) * B + 2, TURF + 1, (z + 1) * B, on);
  });
}

export function marketPlace(model: Model): void {
  model.box(20 * B, TURF - 1, 17 * B, 9 * B, 1, 2 * B, "path");
  stall(model, 19, TURF, 14, "red", [pumpkin, melon]);
  stall(model, 24, TURF, 14, "water", [hay, () => undefined, pumpkin]);
  villager(model, 22 * B + 4, TURF, 18 * B, "z");
  villager(model, 26 * B + 4, TURF, 18 * B, "z", "purple.30");
  player(model, 20 * B + 4, TURF, 18 * B + 4, { to: "x", arms: "out", shirt: "water" });
}

/** The game with the Andrews: they appear on the yellow blocks. */
export function whackAnAndrew(model: Model): void {
  const andrews = new Set([0, 2, 4, 7]);
  for (let i = 0; i < 9; i++) {
    const [x, z] = [24 + (i % 3) * 2, 22 + Math.floor(i / 3) * 2];
    model.box(x * B, TURF - 1, z * B, B, 1, B, "straw");
    if (andrews.has(i)) andrew(model, x * B + 4, TURF, z * B + 4);
  }
  player(model, 27 * B + 4, TURF, 25 * B, { to: "-x", arms: "up", shirt: "red" });
}

export function animals(model: Model): void {
  fence(model, 24 * B, TURF, 27 * B, "x", 6);
  fence(model, 24 * B, TURF, 27 * B, "z", 3);
  fence(model, 29 * B, TURF, 27 * B, "z", 3);
  fence(model, 24 * B, TURF, 29 * B, "x", 6);
  cow(model, 26 * B, TURF, 28 * B + 4, "x");
  pig(model, 28 * B, TURF, 28 * B + 4, "x");
  sheep(model, 11 * B, TURF, 12 * B + 4, "z");
  chicken(model, 16 * B, TURF, 24 * B, "z");
  chicken(model, 12 * B, TURF, 28 * B, "x");
}

/** The resource world: a pit in steps, with rails at its bottom. */
export function quarry(model: Model): void {
  const finds = [[16, 27, "sand"], [18, 25, "straw"], [18, 28, "red"], [20, 26, "diamond"], [22, 25, "dark"], [17, 29, "dark"], [21, 27, "leaf"]] as const;
  for (const [x, z, ink] of finds) ore(model, x * B, (LEVEL - pitDepth(x, z) - 1) * B, z * B, ink);
  const floor = TURF - PIT.steps * B;
  rails(model, 21 * B, floor, 28 * B, "z", 2);
  minecart(model, 21 * B, floor + 1, 28 * B + 3, "z");
  player(model, 20 * B, floor, 29 * B, { arms: "up", tool: "pick", shirt: "red" });
  chest(model, 15 * B, TURF, 27 * B, { to: "x" });
}

/** An open book on a lectern, in front of its shelves. */
export function library(model: Model): void {
  model.box(9 * B, TURF - 1, 19 * B, 4 * B, 1, 3 * B, planks);
  for (const up of [0, 1]) for (let i = 0; i < 4; i++) bookshelf(model, (9 + i) * B, TURF + up * B, 18 * B);
  lectern(model, 10 * B, TURF, 20 * B, "z");
  player(model, 12 * B, TURF, 21 * B, { shirt: "water" });
}

export function jettyAndBoat(model: Model): void {
  model.box(8 * B, TURF, 25 * B, 5 * B, 1, B, planks);
  for (const x of [8, 11]) model.box(x * B + 3, TURF - 2 * B, 25 * B + 3, 2, 2 * B, 2, "plank.10");
  player(model, 8 * B + 5, TURF + 1, 25 * B + 4, { arms: "out", tool: "rod", shirt: "leaf" });
  boat(model, 4 * B, TURF - 2, 21 * B, "z");
}

/** The first evening: a bed, a fire, and what else somebody needs. On the summit a banner. */
export function campAndSummit(model: Model, heights: Heights): void {
  const y = heights[4][12] * B;
  bed(model, 6 * B - 4, y, 12 * B, "z");
  craftingTable(model, 2 * B, y, 12 * B);
  furnace(model, 2 * B, y, 13 * B, "x");
  campfire(model, 4 * B - 4, y, 13 * B);
  const { x, z, height } = highestColumn(heights);
  const [poleX, foot, poleZ] = [x * B + 3, height * B, z * B + 3];
  model.box(poleX + 3, foot, poleZ, 1, 2 * B + 4, 1, "wood.10").box(poleX - 1, foot + 2 * B + 4, poleZ, 9, 1, 1, "wood.10");
  model.box(poleX, foot + 6, poleZ + 1, 7, 2 * B - 1, 1, (_i, j) => ((j - foot) % 8 < 3 ? "straw" : "red"));
}

function highestColumn(heights: Heights): { x: number; z: number; height: number } {
  let highest = { x: 0, z: 0, height: heights[0][0] };
  heights.forEach((row, x) => row.forEach((height, z) => {
    if (height > highest.height) highest = { x, z, height };
  }));
  return highest;
}

/** A Skyblock island. Its water falls into the lake. */
export function skyIsland(model: Model): void {
  const [x, top, z, size] = [0, TURF + 10 * B, 23, 5];
  floatingLand(model, x, top, z, size);
  oak(model, x + 1, top, z + 1, { trunk: 2 });
  chest(model, 4 * B, top, z * B + 2);
  model.box(3 * B, top - 2, (z + 4) * B, B, 2, B, null).box(3 * B, top - 2, (z + 4) * B, B, 1, B, "water");
  model.box(3 * B, TURF - 2, (z + 5) * B, B, top - TURF + 1, 2, "water.-20");
}
