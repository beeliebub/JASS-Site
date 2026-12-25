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
    player(model, 7 * B + 4, LAND, 4 * B + 2, { arms: "out", tool: "pick", metal: "diamond", shirt: "red" });
    player(model, B + 4, LAND, 4 * B + 4, { arms: "out", tool: "pick", metal: "stone.10", shirt: "leaf" });
    torch(model, 3 * B + 4, LAND, 3 * B + 1);
    for (const [x, z] of [[4 * B + 2, 3 * B + 4], [5 * B + 3, 4 * B], [5 * B, 5 * B]]) drop(model, x, LAND, z, "stone.8");
    return { model };
  },
};

/** Ore that somebody breaks across a ravine flies straight to them. */
export const telekinesis: Scene = {
  build() {
    const inRavine = (x: number) => x === 3 || x === 4;
    const model = slab(8, 6, 8, (x) => (inRavine(x) ? 1 : x < 3 ? 6 : 4), { soil: (x) => (inRavine(x) ? 0 : 1), top: (x) => (inRavine(x) ? "lava" : "grass") });
    model.blocks(2, 4, 3, 1, 1, 1, null);
    ore(model, 2 * B, 3 * B, 3 * B, "diamond");
    ore(model, 2 * B, 4 * B, 4 * B, "diamond");
    ore(model, 2 * B, 2 * B, 5 * B, "red");
    ore(model, 2 * B, 3 * B, B, "sand");
    drop(model, 3 * B, 4 * B + 5, 3 * B + 3, "diamond");
    drop(model, 4 * B, 5 * B + 1, 3 * B + 3, "diamond");
    drop(model, 5 * B, 5 * B + 3, 3 * B + 4, "diamond");
    player(model, 7 * B, 4 * B, 3 * B + 4, { to: "-x", arms: "out", tool: "pick", metal: "diamond", shirt: "red" });
    shortGrass(model, 6, 4 * B, 1);
    shortGrass(model, 0, 6 * B, 4);
    return { model };
  },
};

/** The resource world: a pit that goes down in steps, with everything to be found in it. */
export const quarry: Scene = {
  build() {
    const model = slab(9, 9, 8, (x, z) => 1 + terrace(x, z), { soil: (x, z) => (terrace(x, z) === TERRACES ? 1 : 0), top: (x, z) => (terrace(x, z) === TERRACES ? "grass" : "stone") });
    for (const [x, z, ink] of [[1, 4, "diamond"], [4, 1, "straw"], [2, 6, "sand"], [6, 2, "red"], [3, 5, "dark"], [5, 3, "leaf"], [7, 1, "dark"], [1, 7, "sand"]] as const) ore(model, x * B, terrace(x, z) * B, z * B, ink);
    model.blocks(8, 1, 3, 1, 1, 1, cobble);
    rails(model, 5 * B, B, 4 * B, "z", 5);
    minecart(model, 5 * B, B + 1, 6 * B, "z");
    for (const [a, b, ink] of [[2, 2, "stone.10"], [4, 5, "sand"], [2, 6, "dark"]] as const) drop(model, 5 * B + a, B + 5, 6 * B + b, ink);
    player(model, 7 * B + 4, B, 5 * B + 4, { arms: "up", tool: "pick", shirt: "red" });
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
