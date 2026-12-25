import type { Material } from "../inks";
import { bed, cactus, chest, cobble, melon, netherPortal, ore, planks, pumpkin, tnt, torch } from "../parts/blocks";
import { drop, treasureMap } from "../parts/items";
import { floatingLand, LAND, meadow, oak, shortGrass, slab, turfBlock } from "../parts/land";
import { zombie } from "../parts/mobs";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B, hash, Model } from "../voxel";

/** Somebody steps out of a portal, and home is not far. */
export const travel: Scene = {
  build() {
    const model = meadow(7, 7, 8, (x, z) => (x === 3 && z > 2 ? "path" : "grass"));
    netherPortal(model, B, LAND, B, "x");
    player(model, 3 * B + 2, LAND, 4 * B, { walks: true, shirt: "red" });
    bed(model, 5 * B + 4, LAND, 4 * B, "z");
    chest(model, 6 * B, LAND, 2 * B + 4);
    torch(model, 2 * B, LAND, 5 * B);
    shortGrass(model, 1, LAND, 5);
    return { model };
  },
};

/** The first island of Skyblock: a tree, a chest, a generator for cobblestone, and the first blocks of a bridge. */
export const island: Scene = {
  build() {
    const model = new Model(10, 13, 7);
    const top = 5 * B;
    floatingLand(model, 0, top, 0, 6);
    oak(model, 2, top, 2, { trunk: 3 });
    chest(model, 4 * B, top, 0);
    // Water and lava meet, and cobblestone is what comes out.
    model.box(B, top - 2, 5 * B, 4 * B, 2, B, null);
    model.box(B, top - 2, 5 * B, B + 4, 1, B, "water").box(3 * B + 4, top - 2, 5 * B, B + 4, 1, B, "lava");
    model.box(2 * B + 4, top - 4, 5 * B, B, 4, B, cobble);
    for (let block = 6; block < 9; block++) model.box(block * B, top - B, 3 * B, B, B, B, cobble);
    player(model, 8 * B + 2, top, 3 * B + 4, { to: "x", arms: "out", shirt: "red" });
    model.box(8 * B + 7, top + 9, 3 * B + 6, 3, 3, 3, cobble);
    return { model };
  },
};

/** Night: a full moon, somebody who would like to sleep, and somebody who doesn't let them. */
export const moon: Scene = {
  build() {
    const model = meadow(7, 7, 9);
    const [x, y, z, size] = [B, LAND + 3 * B, 0, 4 * B];
    model.box(x, y, z, size, size, 1, (i, j) => {
      const [a, b] = [(i - x) >> 2, (j - y) >> 2];
      return CRATERS.has(`${a}${b}`) ? "white.22" : hash(a, b, 8) < 0.3 ? "white.8" : "white";
    });
    // The moon hangs above the last row of cubes. Without that row its shadow falls on nothing.
    model.box(0, 0, 0, 7 * B, LAND, 1, null);
    bed(model, B, LAND, 3 * B, "x");
    torch(model, 3 * B + 4, LAND, 3 * B + 1);
    player(model, 3 * B, LAND, 5 * B + 4, { to: "x", arms: "up", tool: "sword", shirt: "red" });
    zombie(model, 5 * B + 4, LAND, 3 * B + 4, "z");
    return { model };
  },
};

const CRATERS: ReadonlySet<string> = new Set(["14", "24", "23", "42", "11", "41", "52", "65"]);

/** Buried treasure on a beach. The map was right. */
export const quest: Scene = {
  build() {
    const model = slab(7, 7, 6, () => 3, { soil: 3, top: () => "sand" });
    model.box(0, 0, 0, 7 * B, 3 * B, 7 * B, (x, y, z) => (y < B ? (y % 4 === 3 ? "sand.30" : "sand.20") : hash(x >> 1, y >> 1, z >> 1) < 0.12 ? "sand.8" : "sand"));
    model.box(0, 2 * B, 0, 2 * B, B, 7 * B, "water").box(0, 3 * B - 1, 0, 2 * B, 1, 7 * B, null);
    const top = 3 * B;
    model.blocks(2, 1, 4, 3, 2, 3, null);
    chest(model, 2 * B, B, 5 * B, { open: true });
    for (const [a, ink] of [[1, "straw"], [4, "diamond"]] as const) drop(model, 2 * B + a, B + 4, 5 * B + 3, ink, 2);
    player(model, 6 * B, top, 5 * B, { to: "-x", arms: "out", tool: "shovel", shirt: "red" });
    player(model, 4 * B, top, 2 * B, { arms: "both", shirt: "leaf" });
    treasureMap(model, 4 * B - 4, top + 6, 2 * B + 5);
    cactus(model, 6 * B, top, 0, 2);
    return { model };
  },
};

/** Rando: the block says dirt, and what comes out of it can be anything. */
export const crate: Scene = {
  build() {
    const model = meadow(8, 7, 6);
    const finds: ((x: number, y: number, z: number) => void)[] = [
      (x, y, z) => pumpkin(model, x, y, z),
      (x, y, z) => tnt(model, x, y, z),
      (x, y, z) => ore(model, x, y, z, "diamond"),
      (x, y, z) => melon(model, x, y, z),
    ];
    finds.forEach((put, i) => {
      model.box((i * 2 + 0) * B, LAND, 0, B, B, B, "stone.-20").box((i * 2) * B, LAND + 6, 0, B, 2, B, "stone.-34");
      put(i * 2 * B, LAND + B, 0);
    });
    chest(model, 0, LAND, 3 * B, { to: "x", open: false });
    model.blocks(3, 2, 3, 1, 1, 1, "soil");
    turfBlock(model, 3, LAND + B, 3);
    turfBlock(model, 2, LAND, 3);
    player(model, 5 * B + 2, LAND, 3 * B + 4, { to: "-x", arms: "out", tool: "shovel", shirt: "red" });
    const inks: readonly [number, number, number, Material][] = [[2, 0, 5, "diamond"], [3, 0, 6, "ore"], [4, 0, 5, "purple"], [1, 0, 5, "red"], [5, 0, 6, "straw"]];
    for (const [x, y, z, ink] of inks) drop(model, x * B + 2, LAND + y, z * B - 2, ink);
    model.blocks(7, 2, 5, 1, 1, 1, planks);
    return { model };
  },
};
