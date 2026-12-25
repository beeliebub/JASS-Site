import { chest, cobble, minecart, ore, rails, torch } from "../parts/blocks";
import { drop } from "../parts/items";
import { LAND, shortGrass, slab } from "../parts/land";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B } from "../voxel";

/** Two tunnels into the same hill: one block wide, and three by three. */
export const tunneller: Scene = {
  build() {
    const model = slab(9, 7, 7, (_x, z) => (z < 3 ? 6 : 2), { soil: 1 });
    model.blocks(1, 2, 1, 1, 2, 2, null);
    model.blocks(4, 2, 1, 3, 3, 2, null);
    ore(model, 5 * B, 3 * B, 0, "diamond");
    ore(model, 4 * B, 2 * B, 0, "diamond");
    ore(model, 6 * B, 2 * B, 0, "straw");
    torch(model, 4 * B + 1, LAND, B + 5);
    ore(model, 3 * B, 3 * B, 2 * B, "sand");
    ore(model, 7 * B, 3 * B, 2 * B, "red");
    ore(model, 2 * B, 4 * B, 2 * B, "straw");
    player(model, 5 * B + 6, LAND, 3 * B + 2, { to: "-z", arms: "out", tool: "pick", metal: "diamond", shirt: "red" });
    player(model, B + 4, LAND, 4 * B, { to: "-z", arms: "out", tool: "pick", metal: "stone.10", shirt: "leaf" });
    torch(model, 3 * B + 4, LAND, 3 * B + 1);
    for (const [x, z] of [[6 * B + 4, 4 * B + 2], [5 * B, 5 * B], [7 * B, 5 * B + 3], [3 * B, 5 * B]]) drop(model, x, LAND, z, "stone.8");
    return { model };
  },
};

/** Ore that somebody breaks across a ravine flies straight to them. */
export const telekinesis: Scene = {
  build() {
    const inRavine = (x: number) => x > 1 && x < 6;
    const model = slab(9, 6, 8, (x) => (inRavine(x) ? 2 : x < 2 ? 6 : 4), { soil: (x) => (inRavine(x) ? 0 : 1) });
    model.blocks(2, 1, 0, 4, 1, 6, "lava");
    model.blocks(1, 4, 3, 1, 1, 1, null);
    for (const [y, z, ink] of [[3, 3, "diamond"], [4, 4, "diamond"], [2, 1, "red"], [4, 1, "sand"], [2, 5, "straw"]] as const) ore(model, B, y * B, z * B, ink);
    for (const [x, y] of [[B + 1, 4 * B + 2], [3 * B, 5 * B], [4 * B + 2, 5 * B + 3], [5 * B + 3, 5 * B + 1]]) drop(model, x, y, 3 * B + 4, "diamond");
    player(model, 7 * B + 4, 4 * B, 3 * B + 2, { to: "-x", arms: "out", tool: "pick", metal: "iron", shirt: "red" });
    shortGrass(model, 7, 4 * B, 0);
    shortGrass(model, 0, 6 * B, 4);
    return { model };
  },
};

/** The resource world: a pit that goes down in steps, with everything to be found in it. */
export const quarry: Scene = {
  build() {
    const model = slab(9, 9, 8, (x, z) => 1 + terrace(x, z), { soil: (x, z) => (terrace(x, z) === TERRACES ? 1 : 0), top: (x, z) => (terrace(x, z) === TERRACES ? "grass" : "stone") });
    for (const [x, z, ink] of [[1, 4, "diamond"], [4, 1, "straw"], [2, 6, "sand"], [6, 2, "red"], [3, 5, "dark"], [6, 3, "leaf"], [7, 1, "dark"], [1, 7, "sand"]] as const) ore(model, x * B, terrace(x, z) * B, z * B, ink);
    model.blocks(8, 1, 3, 1, 1, 1, cobble);
    rails(model, 5 * B, B, 4 * B, "z", 5);
    minecart(model, 5 * B, B + 1, 6 * B, "z");
    for (const [a, b, ink] of [[2, 2, "stone.10"], [4, 5, "sand"], [2, 6, "dark"]] as const) drop(model, 5 * B + a, B + 5, 6 * B + b, ink);
    player(model, 6 * B + 5, B, 5 * B, { to: "-z", arms: "out", tool: "pick", shirt: "red" });
    chest(model, 7 * B, B, 7 * B + 1);
    torch(model, 4 * B + 2, B, 7 * B);
    return { model };
  },
};

const TERRACES = 5;

/** Height of the terrace a block belongs to. They step up toward the back corner. */
function terrace(x: number, z: number): number {
  return Math.max(0, TERRACES - Math.min(x, z) - (Math.min(x, z) > 0 ? 1 : 0));
}
