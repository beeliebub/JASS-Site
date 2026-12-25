import { LAND, meadow, pine } from "../parts/land";
import { facing, warden } from "../parts/people";
import { disc, fence, goose } from "../parts/things";
import { scene } from "../scene";
import { B, hash, type Model } from "../voxel";

/** The wide hoe takes three rows of blocks at once. The neighbor has the usual one. */
export const efficacy = scene({
  marks: [
    { at: "wide", side: "left", height: 12, words: "One stroke" },
    { at: "narrow", side: "right", height: 97, words: "Also one stroke" },
  ],
  build() {
    const model = meadow(9, 9, 7);
    const x = B + 2;
    const width = 3 * B;
    const blade = 3 * B + 2;
    furrows(model, x, blade, width, 9 * B - blade);
    sprouts(model, x, 6 * B, width, 3 * B);
    model.box(x, LAND - 1, blade - 2, width, 6, 2, "iron");
    model.box(x + width / 2 - 2, LAND + 5, blade - 2, 4, 2, 2, "iron.14");
    for (let i = 0; i < 9; i++) model.box(x + width / 2 - 1, LAND + 5 + Math.floor(i / 2), blade - 1 - i, 2, 2, 1, "wood");
    warden(model, x + width / 2 - 2, LAND, B - 4, { arms: "out" });

    const narrow = { x: 6 * B + 2, z: 5 * B + 1 };
    furrows(model, narrow.x, narrow.z, B, B);
    warden(model, narrow.x - 1, LAND, narrow.z - 11, { arms: "out", shirt: "water" });
    for (let i = 0; i < 7; i++) model.box(narrow.x + 2, LAND + 6 - i, narrow.z - 5 + i, 1, 2, 1, "wood");
    model.box(narrow.x + 1, LAND - 1, narrow.z + 1, 3, 2, 1, "iron");
    pine(model, 8 * B, LAND, B, { tiers: 3, radius: 5, trunk: 3 });
    return { model, points: { wide: [x + 2, LAND, 5 * B], narrow: [narrow.x + 5, LAND, narrow.z + 5] } };
  },
});

function furrows(model: Model, x: number, z: number, width: number, depth: number): void {
  model.box(x, LAND - 1, z, width, 1, depth, (i) => ((i - x) % 3 === 2 ? "soil.26" : "soil.-6"));
}

function sprouts(model: Model, x: number, z: number, width: number, depth: number): void {
  for (let row = 0; row * 3 < width; row++) {
    for (let plant = 1; plant < depth; plant += 3) {
      if (hash(row, plant, 3) > 0.12) model.box(x + row * 3, LAND, z + plant, 1, 1 + Math.round(hash(row, plant, 4) * 2), 1, "leaf");
    }
  }
}

/** Soup for everybody. The pot is so big that the cook stirs from a plank. */
export const kitchen = scene({
  build() {
    const model = meadow(9, 9, 9);
    const [x, z, radius] = [4 * B + 3, 4 * B + 1, 12];
    const bottom = LAND + 9;
    campFire(model, x, z);
    disc(model, [x, bottom, z], radius - 2, 1, "y", "slate.16");
    disc(model, [x, bottom + 1, z], radius, 12, "y", "slate.4");
    disc(model, [x, bottom + 12, z], radius + 1, 2, "y", (fromMiddle) => (fromMiddle > radius - 1 ? "slate.-10" : "lava.-12"));
    for (const [a, b, ink] of [[-7, 2, "leaf"], [-1, 6, "red"], [6, 4, "leaf"], [3, 8, "white"], [-6, 7, "red"]] as const) model.box(x + a, bottom + 13, z + b, 3, 2, 2, ink);
    const plank = bottom + 14;
    model.box(x - radius - 2, plank, z - 6, radius * 2 + 4, 1, 5, "wood");
    warden(model, x - 1, plank + 1, z - 5, { arms: "out" });
    for (let i = 0; i < 9; i++) model.box(x + 3, plank + 8 - i, z + i, 1, 2, 1, "wood.-10");
    guests(model);
    return { model, points: {} };
  },
});

function campFire(model: Model, x: number, z: number): void {
  for (const [a, b] of [[-11, 3], [3, 10], [9, -4], [-7, -10]]) model.box(x + a, LAND, z + b, 4, 9, 4, "stone.6");
  for (const [a, b, up] of [[-6, 9, 5], [-2, 7, 8], [10, 2, 6], [8, 5, 8], [-8, 7, 3], [10, 6, 4], [0, 9, 4]]) model.box(x + a, LAND, z + b, 2, up, 2, up % 2 ? "straw" : "lava");
}

/** Bowls in hand. */
function guests(model: Model): void {
  warden(model, B, LAND, 7 * B, { to: "x", arms: "out", shirt: "water" });
  model.box(B + 6, LAND + 7, 7 * B + 1, 3, 2, 3, "white");
}

/** The gate was open. The snail has been on the run since this morning. */
export const creatures = scene({
  build() {
    const model = meadow(9, 9, 7);
    const pen = { x: 4, z: 3, size: 5 * B + 1 };
    model.box(pen.x, LAND - 1, pen.z, pen.size, 1, pen.size, "path");
    fence(model, pen.x, LAND, pen.z, { along: "x", length: pen.size });
    fence(model, pen.x, LAND, pen.z, { along: "z", length: pen.size });
    fence(model, pen.x + pen.size - 1, LAND, pen.z, { along: "z", length: pen.size });
    fence(model, pen.x, LAND, pen.z + pen.size - 1, { along: "x", length: 2 * B });
    goose(model, pen.x + 5, LAND, pen.z + 5);
    goose(model, pen.x + 17, LAND, pen.z + 8, "x");
    snail(model, 3 * B, LAND, 7 * B - 1);
    warden(model, 7 * B + 3, LAND, 3 * B + 2, { arms: "raise" });
    net(model, 7 * B + 7, LAND + 11, 3 * B + 2);
    return { model, points: {} };
  },
});

function net(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 1, 9, 1, "wood");
  model.box(x - 3, y + 9, z, 7, 1, 1, "wood");
  model.box(x - 3, y + 9, z, 1, 7, 1, "wood");
  model.box(x + 3, y + 9, z, 1, 7, 1, "wood");
  model.box(x - 3, y + 15, z, 7, 1, 1, "wood");
  model.box(x - 2, y + 10, z, 5, 5, 1, (i, j) => ((i + j) % 2 ? "white" : null));
}

/** On its way along x, so that its house shows. */
function snail(model: Model, x: number, y: number, z: number): void {
  const box = facing(model, x, y, z, "x");
  box(0, 0, 0, 6, 3, 25, "sand");
  box(1, 3, 20, 4, 5, 5, "sand");
  for (const side of [1, 4]) {
    box(side, 8, 23, 1, 4, 1, "sand");
    box(side, 12, 23, 1, 2, 1, "dark");
  }
  const middle = [x + 10, y + 11] as const;
  disc(model, [...middle, z], 9, 6, "z", "straw");
  disc(model, [...middle, z + 5], 9, 1, "z", (fromMiddle, across, up) => ((fromMiddle + Math.atan2(up, across) * 0.65 + 9) % 4 < 1.25 ? "roof" : "straw"));
}
