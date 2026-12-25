import {
  anvil, barrel, bookshelf, brewingStand, cauldron, chest, craftingTable, enchantingTable, furnace, grindstone, itemFrame, planks,
  smithingTable, sprite,
} from "../parts/blocks";
import { drop, gem } from "../parts/items";
import { LAND, meadow } from "../parts/land";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B, type Model } from "../voxel";

/** An enchanting table between its bookshelves, and the gem it has just given. */
export const gems: Scene = {
  build() {
    const model = meadow(7, 7, 6);
    for (let i = 1; i < 6; i++) for (const up of [0, B]) {
      bookshelf(model, i * B, LAND + up, 0);
      bookshelf(model, 0, LAND + up, i * B);
    }
    model.box(B, LAND - 1, B, 5 * B, 1, 5 * B, planks);
    enchantingTable(model, 2 * B + 4, LAND, 2 * B + 4);
    player(model, 5 * B, LAND, 2 * B + 4, { arms: "out", shirt: "red" });
    gem(model, 5 * B + 1, LAND + 11, 3 * B + 1);
    gem(model, 2 * B, LAND, 5 * B);
    gem(model, 3 * B + 4, LAND, 5 * B + 2);
    return { model };
  },
};

const SWORD = sprite(["....dd", "...ddd", "s.ddd.", ".sdd..", ".ws...", "w..s.."], { d: "diamond", s: "slate.30", w: "wood" });
const PICK = sprite([".iii..", "...wi.", "...wii", "..w..i", ".w...i", "w....."], { i: "iron.-20", w: "wood" });
const APPLE = sprite(["...w..", ".rrrr.", "rrrrrr", "rrrrrr", ".rrrr.", "......"], { r: "red", w: "wood" });
const SHARD = sprite(["....p.", "...pp.", "..ppp.", ".ppp..", ".pp...", "......"], { p: "purple" });
const DIAMOND = sprite(["......", ".dddd.", "dddddd", ".dddd.", "..dd..", "......"], { d: "diamond" });
const WHEAT = sprite(["...s.s", "..sss.", ".sss..", "..ss..", ".s....", "s....."], { s: "straw" });

/** A storage room: barrels with a frame on each that says what is inside, and a wide chest. */
export const storage: Scene = {
  build() {
    const model = meadow(7, 7, 6, (x, z) => (x < 6 && z < 5 ? "plank" : "grass"));
    const pictures = [SWORD, APPLE, SHARD, DIAMOND, WHEAT, PICK];
    for (let i = 0; i < 6; i++) for (const up of [0, 1]) {
      barrel(model, i * B, LAND + up * B, 0);
      if ((i + up) % 2 === 0) itemFrame(model, i * B + 1, LAND + up * B + 1, B, "z", pictures[(i + up * 3) % pictures.length]);
    }
    for (const up of [0, 1]) for (let i = 1; i < 4; i++) barrel(model, 0, LAND + up * B, i * B);
    itemFrame(model, B, LAND + B + 1, 2 * B + 1, "x", WHEAT);
    itemFrame(model, B, LAND + 1, 3 * B + 1, "x", APPLE);
    chest(model, 2 * B + 4, LAND, 3 * B, { wide: true, open: true });
    for (const [a, ink] of [[2, "diamond"], [6, "red"], [10, "straw"]] as const) drop(model, 2 * B + 4 + a, LAND + 4, 3 * B + 3, ink);
    player(model, 5 * B, LAND, 5 * B + 2, { to: "-x", arms: "out", shirt: "red" });
    drop(model, 3 * B + 7, LAND + 11, 5 * B + 4, "leaf");
    return { model };
  },
};

/** Brewing stands with their potions, and orbs of experience on their way to somebody. */
export const potions: Scene = {
  build() {
    const model = meadow(7, 7, 6);
    model.blocks(0, 2, 0, 6, 1, 1, planks);
    bookshelf(model, 0, LAND, 0);
    bookshelf(model, 0, LAND + B, 0);
    for (const [x, potion] of [[1, "pink"], [3, "diamond"], [5, "purple"]] as const) brewingStand(model, x * B, LAND + B, 0, potion);
    chest(model, 0, LAND, 2 * B, { to: "x" });
    cauldron(model, 0, LAND, 4 * B);
    player(model, 4 * B, LAND, 4 * B, { arms: "both", shirt: "red" });
    for (const [x, y, z, size] of [[2, 1, 5, 2], [2, 6, 6, 2], [5, 4, 5, 2], [6, 1, 4, 3], [3, 1, 6, 3], [5, 10, 3, 2], [1, 9, 5, 2], [6, 7, 6, 2]]) orb(model, x * B + 3, LAND + y, z * B - 2, size);
    return { model };
  },
};

function orb(model: Model, x: number, y: number, z: number, size: number): void {
  model.box(x, y, z, size, size, size, "leaf.-34").box(x, y + size - 1, z, 1, 1, size, "straw");
}

/** Where gear is made and repaired: anvil, grindstone, smithing table, and the tools on the wall. */
export const workshop: Scene = {
  build() {
    const model = meadow(7, 7, 6, (x, z) => (x < 6 && z < 5 ? "stone.8" : "grass"));
    model.blocks(0, 2, 0, 6, 3, 1, planks);
    for (const x of [0, 5]) model.blocks(x, 2, 0, 1, 3, 1, "wood.20");
    itemFrame(model, B + 1, LAND + B + 5, B, "z", PICK);
    itemFrame(model, 2 * B + 5, LAND + B + 5, B, "z", SWORD);
    itemFrame(model, 4 * B + 1, LAND + B + 5, B, "z", SHARD);
    furnace(model, 0, LAND, B, "x");
    furnace(model, 0, LAND, 2 * B, "x");
    craftingTable(model, 0, LAND, 3 * B);
    smithingTable(model, 2 * B, LAND, B);
    grindstone(model, 4 * B, LAND, B);
    anvil(model, 3 * B, LAND, 4 * B);
    model.box(3 * B + 1, LAND + 8, 4 * B + 3, 7, 1, 1, "diamond").box(3 * B - 1, LAND + 8, 4 * B + 3, 2, 1, 1, "wood");
    player(model, 5 * B, LAND, 4 * B + 2, { to: "-x", arms: "both", shirt: "red" });
    return { model };
  },
};
