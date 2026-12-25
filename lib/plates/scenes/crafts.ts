import type { Ink } from "../inks";
import { chest } from "../parts/built";
import { LAND, meadow } from "../parts/land";
import { warden } from "../parts/people";
import { disc } from "../parts/things";
import { scene } from "../scene";
import { B, type Model } from "../voxel";

/** A pick with three settings. Two gems are in, the third is on its way. */
export const gems = scene({
  build() {
    const model = meadow(9, 9, 10);
    const [x, z] = [3 * B + 2, 2 * B + 3];
    model.box(x - 5, LAND, z - 3, 17, 2, 12, "stone.8");
    model.box(x - 3, LAND + 2, z - 1, 13, 2, 8, "stone");
    model.box(x - 1, LAND, z, 9, 40, 6, "wood");
    pickHead(model, x + 3, LAND + 39, z);
    ([["red", 27], ["leaf", 17], [null, 7]] as const).forEach(([ink, up]) => {
      model.box(x - 1, LAND + up, z + 5, 9, 9, 2, "straw");
      model.box(x, LAND + up + 1, z + 5, 7, 7, 2, null);
      model.box(x, LAND + up + 1, z + 5, 7, 7, 1, "dark");
      if (ink) gemInSetting(model, x + 1, LAND + up + 1, z + 6, ink);
    });
    warden(model, x, LAND, z + 3 * B, { arms: "up" });
    gemInSetting(model, x, LAND + 12, z + 3 * B, "water");
    return { model, points: {} };
  },
});

/** Seen from the front: a thick middle, and two arms that bend down toward their points. */
function pickHead(model: Model, middle: number, y: number, z: number): void {
  const steps: [from: number, length: number, drop: number, height: number][] = [[4, 7, 0, 7], [11, 6, 2, 6], [17, 5, 5, 5], [22, 3, 8, 4]];
  model.box(middle - 5, y - 1, z - 1, 11, 9, 8, "iron.12");
  for (const [from, length, drop, height] of steps) {
    model.box(middle + 1 + from, y - drop, z, length, height, 6, "iron");
    model.box(middle - from - length, y - drop, z, length, height, 6, "iron");
  }
}

function gemInSetting(model: Model, x: number, y: number, z: number, ink: Ink): void {
  model.box(x + 1, y, z, 3, 7, 2, ink);
  model.box(x, y + 1, z, 5, 5, 2, ink);
  model.box(x + 1, y + 1, z + 2, 3, 5, 1, `${ink}.-16`);
  model.box(x + 1, y + 4, z + 2, 1, 1, 1, `${ink}.-60`);
}

/** Everything has its place. Only one thing can't be found. */
export const storage = scene({
  build() {
    const model = meadow(9, 9, 9);
    shelves(model, 4, LAND, 4);
    openChest(model, 3 * B, LAND, 5 * B + 2);
    legsInTheAir(model, 3 * B + 8, LAND + 9, 5 * B + 6);
    for (const [x, z, ink] of [[2 * B - 3, 7 * B, "red"], [7 * B, 7 * B + 2, "water"], [6 * B + 3, 5 * B, "leaf"]] as const) model.box(x, LAND, z, 4, 4, 4, ink);
    model.box(5 * B, LAND, 8 * B + 1, 5, 1, 4, "straw");
    model.box(5 * B + 1, LAND + 1, 8 * B + 2, 3, 2, 2, "straw");
    return { model, points: {} };
  },
});

/** Three boards with chests, barrels and boxes, each kind in its own row. */
function shelves(model: Model, x: number, y: number, z: number): void {
  const width = 46;
  for (const side of [0, width - 2]) model.box(x + side, y, z, 2, 36, 9, "wood.16");
  for (const board of [0, 12, 24, 35]) model.box(x, y + board, z, width, 1, 9, "wood.-6");
  model.box(x + 2, y + 1, z, width - 4, 34, 1, "wood.30");
  for (let place = 0; place < 5; place++) {
    const left = x + 4 + place * 8;
    chest(model, left, y + 25, z + 3);
    disc(model, [left + 3, y + 17, z + 2], 4, 7, "z", (fromMiddle) => (fromMiddle > 3.2 ? "wood" : "sand"));
    model.box(left, y + 1, z + 2, 6, 7, 6, "cloth");
    model.box(left + 1, y + 3, z + 7, 4, 3, 1, (["red", "straw", "leaf", "water", "white"] as const)[place]);
  }
}

function openChest(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 21, 11, 14, "wood");
  model.box(x + 1, y + 4, z + 1, 19, 7, 12, null);
  model.box(x + 1, y + 3, z + 1, 19, 1, 12, "dark");
  model.box(x, y + 10, z + 13, 21, 1, 1, "straw");
  model.box(x, y + 11, z - 3, 21, 12, 3, "wood.-8");
  model.box(x + 1, y + 11, z - 1, 19, 11, 1, "dark");
  model.box(x + 9, y + 7, z + 14, 3, 4, 1, "straw");
}

function legsInTheAir(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 5, 3, 3, "cloth");
  model.box(x, y + 3, z, 5, 2, 3, "pine");
  model.box(x, y + 5, z, 2, 6, 3, "pine");
  model.box(x + 3, y + 5, z, 2, 4, 3, "pine");
  model.box(x, y + 10, z, 2, 2, 5, "wood");
  model.box(x + 3, y + 8, z, 2, 5, 2, "wood");
}

/** The label said nothing about this. Hat, boots and bottle can still be seen. */
export const potions = scene({
  build() {
    const model = meadow(9, 9, 9);
    const [x, y, z] = [5, LAND, 5];
    const rows: (readonly [Ink, number])[][] = [
      [["water", 6], ["red", 9], ["leaf", 7], ["ore", 9]],
      [["leaf", 8], ["ore", 6], ["water", 9], ["red", 7]],
    ];
    model.box(x, y, z, 44, 33, 9, "wood.10");
    rows.forEach((row, i) => {
      model.box(x + 2, y + 2 + i * 15, z + 1, 40, 14, 8, null);
      model.box(x + 2, y + 2 + i * 15, z, 40, 14, 1, "wood.44");
      row.forEach(([ink, height], place) => bottle(model, x + 4 + place * 9, y + 2 + i * 15, z + 2, ink, height));
    });
    unseen(model, 4 * B + 2, LAND, 6 * B);
    return { model, points: {} };
  },
});

function unseen(model: Model, x: number, y: number, z: number): void {
  for (const boot of [0, 4]) {
    model.box(x + boot, y, z, 2, 2, 5, "wood");
    model.box(x + boot, y, z + 5, 2, 1, 1, "wood");
  }
  model.box(x, y + 2, z, 6, 12, 4, "ghost");
  model.box(x - 1, y + 14, z - 1, 8, 1, 7, "straw");
  model.box(x + 1, y + 15, z + 1, 4, 3, 3, "straw");
  model.box(x + 6, y + 8, z + 1, 5, 2, 2, "ghost");
  bottle(model, x + 11, y + 7, z - 1, "leaf", 3);
}

/** A round belly, a neck and a cork. */
function bottle(model: Model, x: number, y: number, z: number, ink: Ink, height: number): void {
  model.box(x, y, z, 6, height, 6, ink);
  model.box(x + 1, y + height, z + 1, 4, 1, 4, `${ink}.-20`);
  model.box(x + 2, y + height + 1, z + 2, 2, 2, 2, "white.8");
  model.box(x + 2, y + height + 3, z + 2, 2, 1, 2, "wood");
  model.box(x + 1, y + 1, z + 5, 1, height - 2, 1, `${ink}.-55`);
}

/** The tools hang in perfect order. The plank is being cut on the wrong side. */
export const workshop = scene({
  build() {
    const model = meadow(9, 9, 9);
    toolWall(model, 4, LAND, 6);
    const [x, y, z] = [2 * B, LAND, 4 * B + 2];
    for (const a of [0, 19]) for (const b of [0, 9]) model.box(x + a, y, z + b, 3, 9, 3, "wood.10");
    model.box(x - 1, y + 9, z - 1, 24, 3, 14, "wood");
    model.box(x + 2, y + 12, z + 1, 6, 4, 5, "iron.10");
    model.box(x + 6, y + 12, z + 5, 36, 2, 7, "sand");
    model.box(x + 26, y + 12, z + 5, 1, 1, 7, "dark");
    warden(model, x + 32, y + 14, z + 5, { sits: true, arms: "out" });
    saw(model, x + 26, y + 13, z + 3);
    for (const [a, b] of [[26, 10], [28, 6], [24, 8], [29, 11]]) model.box(x + a, y, z + b, 1, 1, 1, "sand");
    return { model, points: {} };
  },
});

function saw(model: Model, x: number, y: number, z: number): void {
  for (let i = 0; i < 13; i++) model.box(x, y + (i % 2 ? 0 : -1), z + i, 1, 3, 1, "iron");
  model.box(x, y - 1, z + 13, 1, 5, 3, "red");
}

/** A board with the outline of every tool, so that it finds its way back. One is missing. */
function toolWall(model: Model, x: number, y: number, z: number): void {
  for (const post of [0, 41]) model.box(x + post, y, z, 3, 8, 2, "wood.16");
  model.box(x, y + 8, z, 44, 24, 2, "wood.-14");
  const front = z + 2;
  model.box(x + 5, y + 12, front, 2, 15, 1, "wood.20");
  model.box(x + 2, y + 24, front, 8, 4, 2, "iron.10");
  model.box(x + 16, y + 12, front, 2, 14, 1, "wood.20");
  model.box(x + 12, y + 26, front, 10, 2, 1, "iron");
  for (const tip of [12, 21]) model.box(x + tip, y + 24, front, 1, 2, 1, "iron");
  model.box(x + 26, y + 14, z + 1, 4, 14, 1, "wood.30");
  model.box(x + 25, y + 12, z + 1, 6, 4, 1, "wood.30");
  model.box(x + 35, y + 21, front, 5, 7, 1, "red");
  model.box(x + 37, y + 12, front, 1, 9, 1, "iron");
}
