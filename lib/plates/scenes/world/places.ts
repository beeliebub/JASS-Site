import { andrewInHole } from "../../parts/andrew";
import { chest, claimBorder, house, post, signArm } from "../../parts/built";
import { backHalf, door, frontHalf } from "../../parts/doors";
import { floatingLand, oak } from "../../parts/land";
import { gooseWithLoaf, stall } from "../../parts/market";
import { warden } from "../../parts/people";
import { disc, fence, gem, goose } from "../../parts/things";
import { B, hash, type Model } from "../../voxel";
import { type Heights, LEDGE, LEVEL, PIT, pitDepth, TURF } from "./land";

/** The stone square everybody arrives at, and in its middle a pick with a gem in every setting but one. */
export function squareWithMonument(model: Model): void {
  model.box(13 * B, TURF - 1, 15 * B, 5 * B, 1, 5 * B, "stone.14");
  model.box(13 * B + 1, TURF - 1, 15 * B + 1, 5 * B - 2, 1, 5 * B - 2, "stone");
  const [x, z] = [15 * B, 17 * B];
  model.box(x - 4, TURF, z - 3, 13, 2, 11, "stone.8");
  model.box(x - 2, TURF + 2, z - 1, 9, 2, 7, "stone");
  model.box(x, TURF + 4, z, 5, 27, 5, "wood");
  model.box(x - 1, TURF + 30, z - 1, 7, 6, 7, "iron.12");
  for (const [from, length, drop, height] of [[4, 5, 0, 5], [9, 4, 2, 4], [13, 3, 4, 3]]) {
    model.box(x + 2 + from, TURF + 30 - drop, z, length, height, 5, "iron");
    model.box(x + 3 - from - length, TURF + 30 - drop, z, length, height, 5, "iron");
  }
  ([["red", 22], ["leaf", 14], [null, 6]] as const).forEach(([ink, up]) => {
    model.box(x - 1, TURF + up, z + 4, 7, 7, 2, "straw");
    model.box(x, TURF + up + 1, z + 5, 5, 5, 1, "dark");
    if (ink) model.box(x + 1, TURF + up + 1, z + 5, 3, 5, 2, ink).box(x, TURF + up + 2, z + 5, 5, 3, 2, ink);
  });
  warden(model, x + 1, TURF, z + 12, { arms: "up" });
  gem(model, x + 1, TURF + 12, z + 11, "water");
}

/** The path ends at a door. It leads out of another one, high up on the mountain. */
export function twoDoors(model: Model): void {
  const below = { x: B + 4, z: 16 * B - 4 };
  door(model, below.x, TURF, below.z);
  backHalf(model, below.x + 2, TURF, below.z + 4);
  const above = { x: LEDGE.x * B + 3, y: LEDGE.height * B, z: LEDGE.z * B + 3 };
  door(model, above.x, above.y, above.z);
  frontHalf(model, above.x + 2, above.y, above.z + 4);
}

export function signpost(model: Model): void {
  const [x, z] = [18 * B + 2, 21 * B + 2];
  model.box(x - 1, TURF, z - 1, 3, 2, 3, "stone.10");
  post(model, x, TURF, z, 17);
  signArm(model, x + 1, TURF + 12, z, { along: "x", length: 10 });
  signArm(model, x, TURF + 8, z, { along: "x", length: 9, back: true });
}

/** A claim with a house and a field, a board at its gate, and somebody who is not getting in. */
export function homestead(model: Model): void {
  claimBorder(model, 17 * B + 3, TURF, B, 11 * B + 2, 9 * B + 3);
  house(model, 18 * B + 4, TURF, 2 * B, { width: 28, depth: 22, wall: 13 });
  chest(model, 22 * B - 1, TURF, 7 * B + 3);
  warden(model, 19 * B + 4, TURF, 8 * B, { arms: "wave" });
  fieldInOneGo(model, 24 * B + 3, 3 * B + 4);
  boardWithSwitches(model, 27 * B - 1, 11 * B + 2);
  warden(model, 16 * B - 1, TURF, 7 * B + 4, { to: "x", hat: null, shirt: "red", legs: "dark", arms: "hold", tool: "pick" });
}

/** Three rows of blocks with one stroke of a very wide hoe. */
function fieldInOneGo(model: Model, x: number, blade: number): void {
  const [width, end] = [3 * B, 10 * B - 1];
  model.box(x, TURF - 1, blade, width, 1, end - blade, (i) => ((i - x) % 3 === 2 ? "soil.26" : "soil"));
  for (let row = 0; row < width; row += 3) {
    for (let z = blade + 17; z < end; z += 3) if (hash(row, z, 3) > 0.12) model.box(x + row, TURF, z, 1, 1 + Math.round(hash(row, z, 4) * 2), 1, "leaf");
  }
  model.box(x, TURF - 1, blade - 2, width, 6, 2, "iron");
  for (let i = 0; i < 8; i++) model.box(x + 8, TURF + 5 + Math.floor(i / 2), blade - 1 - i, 2, 2, 1, "wood");
  warden(model, x + 7, TURF, blade - 15, { arms: "out" });
}

function boardWithSwitches(model: Model, x: number, z: number): void {
  model.box(x, TURF, z, 1, 9, 1, "wood");
  model.box(x + 13, TURF, z, 1, 9, 1, "wood");
  model.box(x - 1, TURF + 4, z + 1, 16, 11, 1, "wood");
  model.box(x, TURF + 5, z + 2, 14, 9, 1, "paper");
  for (let row = 0; row < 3; row++) {
    model.box(x + 1, TURF + 12 - row * 3, z + 2, 6, 1, 1, "dark");
    model.box(x + 9, TURF + 11 - row * 3, z + 3, 4, 2, 1, row === 2 ? "red" : "leaf");
  }
}

export function marketPlace(model: Model): void {
  model.box(20 * B, TURF - 1, 15 * B, 8 * B, 1, 6 * B, "path");
  stall(model, 20 * B, TURF, 14 * B, { width: 22, depth: 18, goods: ["red", "leaf"] });
  stall(model, 24 * B + 3, TURF, 14 * B, { width: 22, depth: 18, cloth: "water", goods: ["ore", "straw"] });
  warden(model, 21 * B + 3, TURF, 14 * B + 5, { arms: "wave" });
  warden(model, 25 * B + 4, TURF, 14 * B + 5);
  warden(model, 20 * B + 3, TURF, 18 * B + 4, { hat: null, shirt: "water", arms: "wave", to: "x" });
  gooseWithLoaf(model, 24 * B, TURF, 19 * B);
}

/** The game with the Andrews: nine holes, one hammer. */
export function whackAnAndrew(model: Model): void {
  const [x, z, size] = [24 * B, 22 * B, 29];
  model.box(x, TURF, z, size, 4, size, "wood");
  model.box(x + 1, TURF + 3, z + 1, size - 2, 1, size - 2, "grass.-8");
  const heights = [14, 0, 10, 0, 0, 0, 12, 0, 0];
  heights.forEach((height, i) => andrewInHole(model, x + 2 + (i % 3) * 9, TURF, z + 2 + Math.floor(i / 3) * 9, 7, height));
  warden(model, x + 25, TURF, z + 32, { arms: "raise", tool: "hammer" });
}

/** It was in a pen this morning. */
export function runawaySnail(model: Model): void {
  const [x, z] = [25 * B + 4, 28 * B + 4];
  model.box(x, TURF, z, 14, 2, 4, "sand");
  model.box(x + 11, TURF + 2, z, 3, 3, 4, "sand");
  for (const eye of [0, 3]) model.box(x + 13, TURF + 5, z + eye, 1, 3, 1, "sand").box(x + 13, TURF + 7, z + eye, 1, 1, 1, "dark");
  disc(model, [x + 6, TURF + 6, z], 5, 4, "z", (fromMiddle, across, up) => ((fromMiddle + Math.atan2(up, across) * 0.5 + 6) % 3 < 1.1 ? "roof" : "straw"));
}

/** The gate, and next to it whatever may not come along. */
export function quarry(model: Model): void {
  const gate = { x: PIT.x * B + 2, z: 24 * B + 1, width: 17 };
  for (const side of [0, gate.width - 2]) model.box(gate.x + side, TURF, gate.z, 2, 17, 2, "wood");
  model.box(gate.x - 2, TURF + 15, gate.z, gate.width + 4, 2, 2, "wood.-10");
  model.box(gate.x + 4, TURF + 7, gate.z + 1, 9, 8, 1, "straw");
  model.box(gate.x + 6, TURF + 13, gate.z + 2, 5, 1, 1, "dark").box(gate.x + 8, TURF + 8, gate.z + 2, 1, 5, 1, "dark");
  fence(model, gate.x + gate.width - 1, TURF, gate.z, { along: "x", length: 4 * B, height: 5 });
  chest(model, 15 * B - 2, TURF, 25 * B + 2, "x");
  goose(model, 15 * B - 2, TURF, 27 * B);

  const ore = [[16, 27, "ore"], [18, 25, "ore"], [18, 28, "red"], [20, 26, "ore"], [22, 25, "ore"], [17, 29, "ore"], [21, 27, "water"]] as const;
  for (const [x, z, ink] of ore) model.blocks(x, LEVEL - pitDepth(x, z) - 1, z, 1, 1, 1, ink);
  warden(model, 20 * B, TURF - PIT.steps * B, 29 * B - 2, { arms: "raise", tool: "pick" });
}

export function openBook(model: Model): void {
  const [x, z] = [9 * B + 4, 19 * B];
  model.box(x, TURF, z, 21, 1, 15, "roof");
  for (const page of [{ x: x + 1, text: 3, top: 2 }, { x: x + 11, text: 1, top: 0 }]) {
    model.box(page.x, TURF + 1, z + 1, 9, 1, 13, "paper");
    model.box(page.x + page.top, TURF + 2, z + 1, 7, 1, 13, "paper");
    for (let line = 0; line < 4; line++) model.box(page.x + page.text, TURF + 2, z + 3 + line * 3, line === 3 ? 3 : 5, 1, 1, "paper.42");
  }
  warden(model, 13 * B - 2, TURF, 21 * B + 4, { to: "x" });
}

export function jettyAndBoat(model: Model): void {
  model.box(9 * B, TURF, 25 * B, 23, 1, 6, "wood.-8");
  for (const along of [0, 10]) for (const across of [0, 5]) model.box(9 * B + along, TURF - 9, 25 * B + across, 1, 9, 1, "wood");
  warden(model, 9 * B + 3, TURF + 1, 25 * B, { arms: "out" });
  model.box(9 * B + 7, TURF + 7, 25 * B + 5, 1, 1, 9, "wood"); // the rod
  model.box(9 * B + 7, TURF - 2, 25 * B + 14, 1, 10, 1, "white");
  model.box(4 * B, TURF - 2, 22 * B, 6, 3, 14, "wood");
  model.box(4 * B + 1, TURF, 22 * B + 1, 4, 1, 12, "wood.24");
  model.box(4 * B + 1, TURF, 22 * B - 1, 4, 1, 1, "wood");
  model.box(4 * B + 1, TURF, 23 * B + 8, 4, 1, 1, "wood");
  model.box(4 * B, TURF + 1, 22 * B + 6, 6, 1, 1, "wood.-10");
}

export function campAndSummit(model: Model, heights: Heights): void {
  const [x, z] = [3 * B + 4, 12 * B + 2];
  const y = heights[3][12] * B;
  for (let step = 0; step < 6; step++) model.box(x + step, y + step, z, 12 - step * 2, 1, 11, "cloth.-6");
  model.box(x + 4, y, z + 10, 4, 4, 1, "dark");

  const summit = highestColumn(heights);
  const flag = [summit.x * B + 2, summit.height * B, summit.z * B + 2] as const;
  post(model, ...flag, 13);
  model.box(flag[0] + 1, flag[1] + 8, flag[2], 8, 5, 1, "straw");
}

function highestColumn(heights: Heights): { x: number; z: number; height: number } {
  let highest = { x: 0, z: 0, height: heights[0][0] };
  heights.forEach((row, x) => row.forEach((height, z) => {
    if (height > highest.height) highest = { x, z, height };
  }));
  return highest;
}

/** A small island in the air. Its water falls into the lake. */
export function skyIsland(model: Model): void {
  const [x, top, z, size] = [0, TURF + 11 * B, 23 * B, 5];
  floatingLand(model, x, top, z, size);
  oak(model, x + 9, top, z + 9, { radius: 6, trunk: 5, crown: 6 });
  chest(model, x + 20, top, z + 6);
  model.box(x + 14, top - 1, z + 3 * B, 5, 1, 2 * B, "water");
  model.box(x + 14, TURF - 2, z + 5 * B, 5, top - TURF + 2, 2, "water.-20");
}
