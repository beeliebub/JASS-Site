import { chest, cobble, ore, torch } from "../../parts/blocks";
import { drop } from "../../parts/items";
import { zombie } from "../../parts/mobs";
import { player } from "../../parts/people";
import { B, type Model } from "../../voxel";
import { SIZE } from "./land";

/** What the two cut faces of the land show: a tunnel on the right, and on the left what lies below the lake. */
export function cutaway(model: Model): void {
  tunnel(model);
  monsterRoom(model);
  veins(model);
}

/** Three blocks high. Somebody mines at its end, and the drops fly to them from far away. */
function tunnel(model: Model): void {
  model.blocks(SIZE - 2, 2, 6, 2, 3, 17, null);
  for (const [y, z, ink] of [[2, 9, "sand"], [3, 11, "diamond"], [2, 15, "straw"], [3, 17, "red"], [2, 20, "sand"]] as const) ore(model, (SIZE - 3) * B, y * B, z * B, ink);
  model.blocks(SIZE - 2, 2, 6, 2, 1, 1, "stone.8").blocks(SIZE - 2, 3, 6, 1, 1, 1, "stone.8");
  const x = SIZE * B - 5;
  player(model, x, 2 * B, 8 * B + 4, { to: "-z", arms: "out", tool: "pick", metal: "diamond", shirt: "red" });
  player(model, x, 2 * B, 19 * B, { to: "-z", arms: "out", tool: "pick", shirt: "leaf" });
  for (const [z, y, ink] of [[13, 27, "diamond"], [14.5, 29, "stone"], [16, 28, "diamond"], [17.2, 27, "stone"]] as const) drop(model, x, y, Math.round(z * B), ink, 4);
  for (const z of [11, 21]) torch(model, SIZE * B - 3, 2 * B, z * B);
}

/** A dungeon of cobblestone: a spawner, a chest, and who comes out of the spawner. */
function monsterRoom(model: Model): void {
  model.blocks(1, 0, 27, 8, 5, 3, cobble);
  model.blocks(2, 1, 28, 6, 3, 2, null);
  model.blocks(4, 1, 28, 1, 1, 1, (x, y, z) => (x % 3 && y % 3 && z % 3 ? "dark" : "slate.10"));
  model.box(4 * B + 3, B + 2, 28 * B + 6, 2, 3, 1, "lava");
  chest(model, 6 * B, B, 28 * B);
  zombie(model, 3 * B, B, 29 * B + 3, "z");
}

function veins(model: Model): void {
  for (const [x, y, width] of [[11, 0, 8], [12, 1, 5], [13, 2, 2]]) model.blocks(x, y, SIZE - 1, width, 1, 1, "lava");
  for (const [x, y, ink] of [[11, 4, "sand"], [12, 5, "sand"], [25, 4, "dark"], [26, 4, "dark"], [26, 3, "dark"], [27, 6, "sand"], [21, 1, "diamond"], [22, 1, "diamond"]] as const) ore(model, x * B, y * B, (SIZE - 1) * B, ink, y < 3 ? "slate" : "stone");
  for (const [z, y, ink] of [[25, 3, "straw"], [26, 3, "straw"], [3, 5, "sand"], [4, 5, "sand"], [2, 1, "diamond"], [17, 0, "diamond"], [18, 0, "red"], [12, 6, "dark"]] as const) ore(model, (SIZE - 1) * B, y * B, z * B, ink, y < 3 ? "slate" : "stone");
}
