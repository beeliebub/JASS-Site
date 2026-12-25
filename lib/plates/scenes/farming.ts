import { barrel, campfire, cauldron, craftingTable, fence, furnace, hay } from "../parts/blocks";
import { LAND, meadow, shortGrass, wheat } from "../parts/land";
import { chicken, cow, pig, sheep } from "../parts/mobs";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B, type Model } from "../voxel";

/** A hoe that turns nine blocks into farmland at once, beside a field that was made that way. */
export const efficacy: Scene = {
  build() {
    const model = meadow(8, 7, 6);
    for (let x = 0; x < 3; x++) for (let z = 1; z < 7; z++) wheat(model, x, LAND, z, z < 3 ? 1 : z < 5 ? 0.6 : 0.25);
    model.box(3 * B, LAND - 1, B, B, 1, 6 * B, "water");
    for (let x = 4; x < 7; x++) for (let z = 3; z < 6; z++) wheat(model, x, LAND, z, 0);
    player(model, 5 * B + 4, LAND, 2 * B + 2, { arms: "out", tool: "hoe", metal: "diamond", shirt: "red" });
    hay(model, 7 * B, LAND, 0);
    hay(model, 6 * B, LAND, 0);
    hay(model, 7 * B, LAND + B, 0);
    shortGrass(model, 7, LAND, 4);
    return { model };
  },
};

/** Food over a campfire, in a furnace and in a pot. */
export const kitchen: Scene = {
  build() {
    const model = meadow(7, 7, 6);
    barrel(model, B, LAND, 0);
    barrel(model, B, LAND + B, 0);
    furnace(model, 2 * B, LAND, 0);
    furnace(model, 3 * B, LAND, 0);
    craftingTable(model, 4 * B, LAND, 0);
    cauldron(model, 0, LAND, 2 * B);
    campfire(model, 3 * B, LAND, 3 * B);
    for (const [a, b] of [[0, 5], [5, 0]]) model.box(3 * B + a, LAND + 3, 3 * B + b, 3, 1, 3, "pink.14");
    player(model, 5 * B + 4, LAND, 3 * B + 4, { to: "-x", arms: "out", shirt: "white.10" });
    player(model, 2 * B, LAND, 5 * B + 4, { to: "x", shirt: "leaf" });
    chicken(model, 5 * B + 4, LAND, 6 * B, "z");
    return { model };
  },
};

/** The animals of a farm, and one that is just being led in. */
export const creatures: Scene = {
  build() {
    const model = meadow(8, 8, 6);
    pen(model, 0, 0, 6);
    cow(model, 2 * B, LAND, 3 * B, "z");
    pig(model, 4 * B + 2, LAND, 2 * B, "z");
    sheep(model, 4 * B, LAND, 4 * B + 2, "x");
    chicken(model, 2 * B, LAND, 6 * B + 5, "x");
    chicken(model, 3 * B + 4, LAND, 7 * B + 2, "z");
    player(model, 6 * B + 6, LAND, 5 * B, { arms: "out", shirt: "red" });
    for (const [stalk, height] of [[0, 3], [1, 5], [2, 4]]) model.box(6 * B + 8 + stalk, LAND + 6, 5 * B + 6, 1, 4, 1, "leaf.-10").box(6 * B + 8 + stalk, LAND + 10, 5 * B + 6, 1, height, 1, "straw");
    return { model };
  },
};

/** A fence all around, open at the front corner. */
function pen(model: Model, x: number, z: number, size: number): void {
  fence(model, x * B, LAND, z * B, "x", size);
  fence(model, x * B, LAND, z * B, "z", size);
  fence(model, (x + size - 1) * B, LAND, z * B, "z", size - 1);
  fence(model, x * B, LAND, (z + size - 1) * B, "x", size - 2);
}
