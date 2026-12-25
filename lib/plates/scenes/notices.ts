import type { Material } from "../inks";
import { LAND, meadow, pine } from "../parts/land";
import { warden } from "../parts/people";
import { scene } from "../scene";
import { B, type Model } from "../voxel";

/** A menu as a park notice: what it is about, and a switch next to it. */
export const sliders = scene({
  marks: [
    { at: "first", side: "left", height: 9, words: "Build" },
    { at: "second", side: "left", height: 21, words: "Open chests" },
    { at: "third", side: "left", height: 33, words: "Flip switches" },
  ],
  build() {
    const model = meadow(9, 9, 9);
    const [x, y, z] = [6, LAND + 3, 2 * B];
    const [width, height] = [42, 31];
    const front = z + 3;
    model.box(x + 3, LAND, z, 3, 4, 2, "wood");
    model.box(x + width - 6, LAND, z, 3, 4, 2, "wood");
    model.box(x, y, z, width, height, 2, "wood");
    model.box(x + 1, y + 1, z + 2, width - 2, height - 2, 1, "paper");
    const rows = [y + height - 9, y + height - 18, y + height - 27];
    turfPicture(model, x + 4, rows[0], front);
    chestPicture(model, x + 3, rows[1], front);
    leverPicture(model, x + 4, rows[2], front);
    rows.forEach((row, i) => {
      model.box(x + 14, row + 3, z + 2, 12 - i * 2, 1, 1, "dark");
      model.box(x + 14, row + 1, z + 2, 9 - (i % 2) * 3, 1, 1, "paper.30");
      switchOnBoard(model, x + 29, row, front, i < 2);
    });
    warden(model, 6 * B, LAND, 6 * B, { arms: "wave" });
    return { model, points: { first: [x + 3, y + height - 6, front], second: [x + 3, y + height - 15, front], third: [x + 3, y + height - 24, front] } };
  },
});

function turfPicture(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 6, 4, 1, "soil");
  model.box(x, y + 4, z, 6, 2, 1, "grass");
}

function chestPicture(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 8, 3, 1, "wood");
  model.box(x, y + 3, z, 8, 1, 1, "dark");
  model.box(x, y + 4, z, 8, 2, 1, "wood.-8");
  model.box(x + 3, y + 2, z + 1, 2, 2, 1, "straw");
}

function leverPicture(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 6, 2, 1, "stone.12");
  model.box(x + 2, y + 2, z, 2, 4, 1, "wood");
  model.box(x + 2, y + 5, z, 2, 1, 2, "red");
}

function switchOnBoard(model: Model, x: number, y: number, z: number, on: boolean): void {
  model.box(x, y, z, 10, 6, 1, on ? "leaf" : "stone.26");
  model.box(x + (on ? 5 : 1), y + 1, z + 1, 4, 4, 1, "white");
}

/** The guidebook itself, opened, and wide enough to walk on. */
export const help = scene({
  marks: [{ at: "page", side: "right", height: 8, words: "All of it, in-game" }],
  build() {
    const model = meadow(9, 9, 7);
    const [x, z, depth, half] = [3, 8, 38, 24];
    model.box(x - 1, LAND, z - 1, half * 2 + 2, 1, depth + 2, "roof");
    for (let i = 0; i < half; i++) {
      const thickness = pageThickness(half - i);
      model.box(x + i, LAND + 1, z, 1, thickness, depth, "paper");
      model.box(x + half * 2 - 1 - i, LAND + 1, z, 1, thickness, depth, "paper");
    }
    leftPage(model, x + 7, LAND + 4, z + 5);
    rightPage(model, x + half + 4, LAND + 4, z + 5);
    const ribbon = x + half - 4;
    model.box(ribbon, LAND + 4, z + depth - 12, 3, 1, 18, "red");
    model.box(ribbon, LAND, z + depth + 1, 3, 4, 1, "red");
    model.box(ribbon, LAND, z + depth + 1, 3, 1, 5, "red");
    warden(model, x + 13, LAND + 5, z + 22, { to: "x", pack: true });
    return { model, points: { page: [x + 8, LAND + 5, z + 6] } };
  },
});

/** Pages rise from the outer edge and dip into the fold in the middle. */
function pageThickness(fromFold: number): number {
  if (fromFold > 21) return 2;
  if (fromFold > 18) return 3;
  return fromFold > 2 ? 4 : 2;
}

function writtenLine(model: Model, x: number, y: number, z: number, length: number, ink: Material = "paper.42"): void {
  model.box(x, y, z, length, 1, 1, ink);
}

function leftPage(model: Model, x: number, y: number, z: number): void {
  writtenLine(model, x, y, z, 12, "dark");
  for (let i = 1; i < 9; i++) writtenLine(model, x, y, z + i * 3 + 2, i % 4 === 3 ? 9 : 14);
}

/** A small map and what it says about it. */
function rightPage(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 13, 1, 12, "grass");
  model.box(x + 5, y, z + 3, 5, 1, 6, "water");
  model.box(x + 1, y + 1, z + 1, 3, 3, 3, "leaf");
  for (let i = 0; i < 4; i++) writtenLine(model, x, y, z + 16 + i * 3, i === 3 ? 7 : 13);
}

/** The notice board at the trailhead. */
export const board = scene({
  build() {
    const model = meadow(9, 9, 10, (x, z) => (x >= 3 && x <= 5 && z > 3 ? "path" : "grass"));
    const [x, z, width] = [4, 2 * B + 2, 44];
    for (const post of [x + 1, x + width - 4]) {
      model.box(post, LAND, z, 3, 34, 3, "wood");
      model.box(post - 1, LAND, z - 1, 5, 3, 5, "stone.10");
    }
    framedPanel(model, x, LAND + 9, z + 3, width, 20);
    for (let i = 0; i < 4; i++) model.box(x - 3, LAND + 33 + i * 2, z - 5 + i * 2, width + 6, 2, 15 - i * 4, i % 2 ? "pine.-8" : "pine");
    sheet(model, x + 3, LAND + 12, z + 4, 10, 14, "leaf");
    sheet(model, x + 16, LAND + 11, z + 4, 11, 16, "straw");
    sheet(model, x + 30, LAND + 13, z + 4, 10, 13, "red");
    warden(model, 7 * B - 1, LAND, 5 * B, { arms: "wave" });
    pine(model, B, LAND, 8 * B - 2, { tiers: 3, radius: 5, trunk: 3 });
    return { model, points: {} };
  },
});

function framedPanel(model: Model, x: number, y: number, z: number, width: number, height: number): void {
  model.box(x, y, z, width, height, 1, "wood.-10");
  model.box(x, y, z + 1, width, 1, 1, "wood");
  model.box(x, y + height - 1, z + 1, width, 1, 1, "wood");
  model.box(x, y, z + 1, 1, height, 1, "wood");
  model.box(x + width - 1, y, z + 1, 1, height, 1, "wood");
}

/** A sheet of paper with a colored heading, held by a pin. */
function sheet(model: Model, x: number, y: number, z: number, width: number, height: number, heading: Material): void {
  model.box(x, y, z, width, height, 1, "paper");
  model.box(x + 1, y + height - 3, z, width - 2, 2, 1, heading);
  for (let i = 0; i < Math.floor((height - 5) / 2); i++) {
    model.box(x + 1, y + height - 6 - i * 2, z, width - 2 - (i % 3 === 2 ? 3 : 0), 1, 1, "paper.38");
  }
  model.box(x + Math.floor(width / 2), y + height - 1, z + 1, 1, 1, 1, "red");
}

/** A mailbox by the path with its flag up: something has arrived. */
export const mailbox = scene({ build: () => mailboxByThePath(true) });

/** The same place on a day without post. */
export const emptyMailbox = scene({ build: () => mailboxByThePath(false) });

function mailboxByThePath(hasPost: boolean) {
  const model = meadow(9, 9, 8, (_x, z) => (z >= 5 && z <= 6 ? "path" : "grass"));
  const [x, y, z] = [3 * B, LAND + 14, 2 * B];
  model.box(x + 7, LAND, z + 4, 4, 14, 4, "wood");
  model.box(x + 5, LAND, z + 2, 8, 2, 8, "stone.10");
  openMailbox(model, x, y, z);
  if (hasPost) {
    parcel(model, x + 18, y + 2, z + 2);
    flag(model, x + 5, y + 4, z + 13, true);
    warden(model, 7 * B, LAND, 6 * B + 1, { arms: "out" });
    model.box(7 * B - 1, LAND + 5, 6 * B + 7, 7, 6, 1, "paper");
    for (const line of [0, 2]) model.box(7 * B, LAND + 7 + line, 6 * B + 7, 5, 1, 1, "paper.40");
  } else {
    flag(model, x + 4, y + 3, z + 13, false);
    warden(model, 7 * B, LAND, 6 * B + 1);
  }
  pine(model, B, LAND, 7 * B + 3, { tiers: 3, radius: 5, trunk: 3 });
  return { model, points: {} };
}

/** A red box with a rounded top. The open end faces x, its flap hangs down. */
function openMailbox(model: Model, x: number, y: number, z: number): void {
  const [width, depth] = [20, 13];
  model.box(x, y, z, width, 1, depth, "wood.-8");
  model.box(x + 1, y + 1, z, width - 1, 9, depth, "red");
  model.box(x + 1, y + 10, z + 1, width - 1, 2, depth - 2, "red");
  model.box(x + 1, y + 12, z + 3, width - 1, 1, depth - 6, "red.-10");
  model.box(x + width, y + 1, z, 1, 9, depth, "red.10");
  model.box(x + width, y + 10, z + 1, 1, 2, depth - 2, "red.10");
  model.box(x + width, y + 2, z + 1, 1, 8, depth - 2, "dark");
  model.box(x + width, y - 1, z, 5, 1, depth, "red.12");
}

function parcel(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 8, 5, 9, "paper");
  model.box(x + 7, y + 3, z + 6, 1, 2, 2, "red");
  model.box(x, y + 5, z + 1, 7, 1, 7, "paper");
}

function flag(model: Model, x: number, y: number, z: number, up: boolean): void {
  if (up) {
    model.box(x, y, z, 1, 10, 1, "straw");
    model.box(x, y + 7, z, 6, 4, 1, "straw");
  } else {
    model.box(x, y + 1, z, 9, 1, 1, "straw");
    model.box(x, y, z, 3, 3, 1, "straw");
  }
}
