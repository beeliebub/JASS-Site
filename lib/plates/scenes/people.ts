import { campfire, log, sign } from "../parts/blocks";
import { flower, LAND, meadow, shortGrass } from "../parts/land";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B } from "../voxel";

/** Players around a fire, with a lot to say. */
export const chat: Scene = {
  build() {
    const model = meadow(7, 7, 5);
    campfire(model, 3 * B, LAND, 3 * B);
    log(model, 0, LAND, 3 * B, 6);
    log(model, 3 * B, LAND, 0, 6);
    player(model, B, LAND + 6, 3 * B + 4, { to: "x", sits: true, shirt: "leaf" });
    player(model, 3 * B + 4, LAND + 6, B, { to: "z", sits: true, arms: "up", shirt: "purple" });
    player(model, 6 * B, LAND, 3 * B + 4, { to: "-x", arms: "out", shirt: "red" });
    player(model, 3 * B, LAND, 6 * B, { to: "-z", shirt: "water" });
    sign(model, 5 * B, LAND, B, "z", 2);
    flower(model, 0, LAND, 6, "red");
    shortGrass(model, 6, LAND, 6);
    return { model };
  },
};
