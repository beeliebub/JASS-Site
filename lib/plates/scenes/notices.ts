import {
  bookshelf, chest, itemFrame, lamp, lantern, lectern, lever, minecart, planks, rails, sign, stoneBricks, wallSign,
} from "../parts/blocks";
import { PICTURES } from "../parts/items";
import { flower, LAND, meadow, shortGrass } from "../parts/land";
import { villager } from "../parts/mobs";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B } from "../voxel";

/** Levers and the lamps they switch: two are on, one is off. */
export const sliders: Scene = {
  build() {
    const model = meadow(7, 7, 7);
    model.blocks(0, 2, 1, 7, 4, 1, stoneBricks);
    [true, true, false].forEach((on, i) => {
      const x = (1 + i * 2) * B;
      lamp(model, x, LAND + 2 * B, B, on);
      lever(model, x + 2, LAND + B + 2, 2 * B, on);
    });
    player(model, 4 * B, LAND, 4 * B, { to: "-z", arms: "up", shirt: "red" });
    chest(model, 0, LAND, 3 * B, { to: "x" });
    flower(model, 6, LAND, 5, "straw");
    shortGrass(model, 1, LAND, 6);
    return { model };
  },
};

/** A small library with an open book on its lectern. */
export const help: Scene = {
  build() {
    const model = meadow(7, 7, 6);
    model.box(0, LAND - 1, 0, 6 * B, 1, 6 * B, planks);
    for (let i = 0; i < 6; i++) for (const up of [0, 1]) {
      bookshelf(model, i * B, LAND + up * B, 0);
      if (i > 0 && i < 5) bookshelf(model, 0, LAND + up * B, i * B);
    }
    lectern(model, 2 * B + 4, LAND, 2 * B + 4, "z");
    player(model, 5 * B, LAND, 3 * B, { shirt: "red", arms: "both" });
    model.box(5 * B - 3, LAND + 12, 3 * B + 2, 6, 1, 4, "red").box(5 * B - 3, LAND + 13, 3 * B + 2, 6, 1, 4, "paper");
    lantern(model, B + 2, LAND + 2 * B, 2);
    chest(model, B + 2, LAND, 5 * B - 4, { to: "x" });
    return { model };
  },
};

/** The notice wall of a village, and a villager who trades. */
export const board: Scene = {
  build() {
    const model = meadow(7, 7, 7, (_x, z) => (z === 3 ? "path" : "grass"));
    model.blocks(0, 2, 1, 6, 3, 1, planks);
    for (const x of [0, 5]) model.blocks(x, 2, 1, 1, 3, 1, "wood.20");
    model.box(-2, LAND + 3 * B, B - 2, 6 * B + 4, 3, B + 4, "wood.8");
    for (const [x, up] of [[1, 15], [3, 15], [2, 6]]) wallSign(model, x * B, LAND + up, 2 * B, "z");
    for (const [x, up, picture] of [[2, 14, PICTURES.emerald], [4, 14, PICTURES.book], [1, 5, PICTURES.wheat], [3, 5, PICTURES.shard]] as const) itemFrame(model, x * B + 1, LAND + up, 2 * B, "z", picture);
    villager(model, 5 * B + 4, LAND, 5 * B, "z");
    player(model, 2 * B, LAND, 5 * B, { to: "x", arms: "out", shirt: "red" });
    model.box(2 * B + 5, LAND + 10, 5 * B + 2, 2, 3, 2, "leaf.-24");
    flower(model, 6, LAND, 6, "red");
    return { model };
  },
};

/** The rails run past a sign, and a cart with a chest brings what is new. */
export const mailbox: Scene = { build: () => delivery(true) };

/** The same place while nothing is on its way. */
export const emptyMailbox: Scene = { build: () => delivery(false) };

function delivery(arrives: boolean) {
  const model = meadow(8, 7, 6);
  rails(model, 0, LAND, 3 * B, "x", 8);
  sign(model, 2 * B, LAND, B, "z", 2);
  lantern(model, 5 * B + 3, LAND + B, B + 3);
  model.box(5 * B + 3, LAND, B + 3, 2, B, 2, "plank.6");
  if (arrives) {
    minecart(model, 3 * B, LAND + 1, 3 * B, "x");
    chest(model, 3 * B + 2, LAND + 3, 3 * B + 1);
    player(model, 2 * B, LAND, 5 * B + 4, { arms: "up", shirt: "red" });
  } else {
    player(model, 2 * B, LAND, 5 * B + 4, { to: "x", shirt: "red" });
  }
  flower(model, 0, LAND, 5, "straw");
  shortGrass(model, 7, LAND, 1);
  return { model };
}
