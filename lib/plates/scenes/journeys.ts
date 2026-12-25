import type { Ink } from "../inks";
import { chest } from "../parts/built";
import { backHalf, door, frontHalf } from "../parts/doors";
import { floatingLand, LAND, meadow, oak, pine, slab } from "../parts/land";
import { warden } from "../parts/people";
import { disc, gem, goose, heap, ladder } from "../parts/things";
import { scene } from "../scene";
import { B, hash, Model } from "../voxel";

/** Two doors in a meadow and one warden, who is just going through both. */
export const travel = scene({
  build() {
    const model = meadow(9, 8, 7);
    const [enter, leave] = [{ x: B + 3, z: 5 * B - 2 }, { x: 5 * B + 1, z: B - 1 }];
    door(model, enter.x, LAND, enter.z);
    door(model, leave.x, LAND, leave.z);
    backHalf(model, enter.x + 2, LAND, enter.z + 4);
    frontHalf(model, leave.x + 2, LAND, leave.z + 4);
    pine(model, B + 1, LAND, B + 2, { tiers: 3, radius: 5, trunk: 3 });
    return { model, points: {} };
  },
});

/** An island in the air. The bridge is one block longer than yesterday. */
export const island = scene({
  build() {
    const model = new Model(13, 13, 9);
    const top = 8 * B;
    floatingLand(model, 0, top, 0, 7);
    oak(model, 2 * B, top, 2 * B, { radius: 8, trunk: 8, crown: 8 });
    chest(model, B - 2, top, 5 * B);
    model.box(4 * B, top - 1, 5 * B, B, 1, 2 * B, "water");
    model.box(4 * B, top - 4 * B, 7 * B, B, 4 * B, 2, "water");
    for (let block = 0; block < 6; block++) model.box((7 + block) * B, top - B, 3 * B, B, B, B, block > 2 ? "ghost" : block % 2 ? "wood.8" : "wood");
    warden(model, 9 * B - 1, top, 3 * B, { to: "x", arms: "out" });
    model.box(9 * B + 5, top + 5, 3 * B, 5, 5, 5, "wood.8");
    return { model, points: {} };
  },
});

/** Every red moon has to be painted first. */
export const moon = scene({
  build() {
    const model = meadow(9, 9, 11);
    const [x, y, z, radius] = [4 * B + 2, LAND + 27, B + 4, 16];
    const craters = [[-7, 6, 3.2], [5, 9, 2.2], [6, -3, 4], [-4, -8, 2.6], [-11, -2, 1.8]];
    disc(model, [x, y, z], radius, 5, "z", (_fromMiddle, across, up) => {
      const painted = across + Math.round(hash(Math.floor(up / 3), 5) * 5) < 5;
      const inCrater = craters.some(([a, b, size]) => Math.hypot(across - a, up - b) < size);
      if (painted) return inCrater ? "red.22" : "red";
      return inCrater ? "sand.14" : "white";
    });
    ladder(model, x + 1, LAND, z + 9, 26);
    warden(model, x + 1, LAND + 19, z + 7, { arms: "wave" });
    model.box(x + 7, LAND + 30, z + 5, 4, 3, 2, "red");
    paintBucket(model, x + 15, LAND, z + 12);
    pine(model, B + 1, LAND, 7 * B, { tiers: 3, radius: 5, trunk: 3 });
    return { model, points: {} };
  },
});

function paintBucket(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 6, 6, 6, "iron");
  model.box(x + 1, y + 5, z + 1, 4, 1, 4, "red");
  model.box(x + 2, y + 2, z + 5, 2, 4, 1, "red");
  model.box(x + 5, y - 1, z + 7, 5, 1, 4, "red");
}

/** The map is right. The hole is one block off. */
export const quest = scene({
  build() {
    const model = slab(9, 9, 8, () => 5, { soil: 4 });
    const top = 5 * B;
    const floor = B + 3;
    const hole = { x: B + 2, z: 6 * B + 2, width: 2 * B + 2 };
    model.box(hole.x, floor, hole.z, hole.width, top, 3 * B, null);
    warden(model, hole.x + 3, floor, 8 * B - 1, { arms: "raise", tool: "pick" });
    const chestX = hole.x + hole.width + 4;
    model.box(chestX - 1, floor, 8 * B - 2, 13, 12, B + 2, null);
    treasure(model, chestX, floor, 8 * B - 1);
    heap(model, 2, top, 3 * B + 4, 12, "soil");
    for (const [x, z] of [[6 * B, B + 2], [3 * B, B - 1]]) {
      model.box(x, top - 4, z, 8, 4, 8, null);
      model.box(x, top - 5, z, 8, 1, 8, "soil.26");
      heap(model, x + 9, top, z + 1, 6, "soil");
    }
    mapReader(model, 5 * B + 4, top, 5 * B);
    return { model, points: {} };
  },
});

function treasure(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 11, 5, 6, "wood");
  model.box(x, y + 5, z, 11, 1, 6, "straw");
  model.box(x, y + 6, z, 11, 4, 6, "wood.-8");
  model.box(x + 4, y + 4, z + 6, 3, 3, 1, "straw");
}

/** Somebody who has only the map, and holds it so that we can read it too. */
function mapReader(model: Model, x: number, y: number, z: number): void {
  warden(model, x, y, z, { arms: "out", hat: null, shirt: "red", legs: "dark" });
  model.box(x - 4, y + 2, z + 6, 13, 9, 1, "paper");
  for (const [a, b] of [[-3, 9], [-2, 8], [-1, 8], [0, 7], [1, 7], [2, 6]]) model.box(x + a, y + b - 1, z + 6, 1, 1, 1, "soil");
  for (let i = 0; i < 4; i++) for (const b of [i, 3 - i]) model.box(x + 4 + i, y + 3 + b, z + 6, 1, 1, 1, "red");
}

/** What will it be this time? Something with a long neck. */
export const crate = scene({
  build() {
    const model = meadow(9, 9, 8);
    const [x, z, size, height] = [2 * B + 3, B, 23, 19];
    model.box(x, LAND, z, size, height, size, (_x, y) => (Math.floor((y - LAND) / 4) % 2 ? "wood.-4" : "wood.8"));
    model.box(x + 2, LAND + 2, z + 2, size - 4, height, size - 4, null);
    model.box(x + 2, LAND + 2, z + 2, size - 4, 6, size - 4, "straw");
    crateFrame(model, x, LAND, z, size, height);
    goose(model, x + 9, LAND + height - 8, z + 10);
    lid(model, x - 3, LAND + height, z - 2, size + 6);
    ([null, "water", "red"] as const).forEach((find, i) => pedestal(model, 4 + i * 11, 6 * B + 3 + i * 0, find));
    warden(model, 7 * B, LAND, 6 * B, { arms: "up" });
    return { model, points: {} };
  },
});

function crateFrame(model: Model, x: number, y: number, z: number, size: number, height: number): void {
  for (const up of [0, height - 3]) {
    model.box(x, y + up, z + size, size + 1, 3, 1, "sand.20");
    model.box(x + size, y + up, z, 1, 3, size + 1, "sand.20");
  }
  for (const a of [0, size - 3]) {
    model.box(x + a, y, z + size, 3, height, 1, "sand.20");
    model.box(x + size, y, z + a, 1, height, 3, "sand.20");
  }
  model.box(x + size, y, z + size - 2, 1, height, 3, "sand.20");
}

/** Pushed back so far that something can look out. */
function lid(model: Model, x: number, y: number, z: number, size: number): void {
  model.box(x, y, z, size, 2, 11, "sand.20");
  for (const seam of [5, 12, 19]) model.box(x + seam, y + 1, z, 1, 1, 11, "wood");
}

function pedestal(model: Model, x: number, z: number, find: Ink | null): void {
  model.box(x, LAND, z, 7, 7, 7, "stone");
  model.box(x - 1, LAND + 7, z - 1, 9, 1, 9, "stone.-20");
  if (find) gem(model, x + 1, LAND + 8, z + 1, find);
}
