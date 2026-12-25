import type { Ink, Material } from "../inks";
import { B, hash, type Model, type Paint } from "../voxel";
import { facing } from "./people";

/** The blocks of the game. `x`, `y` and `z` are the lower back corner of the block, in small cubes. */

/** Two rows of cubes make a plank. */
export const planks: Paint = (_x, y) => (y % 4 < 2 ? "plank" : "plank.10");
export const cobble: Paint = (x, y, z) => (["stone.6", "stone.18", "stone.-6", "stone.12"] as const)[Math.floor(hash(x >> 1, y >> 1, z >> 1) * 4)];
export const stoneBricks: Paint = (x, y, z) => (y % 4 === 3 || (x + z + (y % 8 < 4 ? 0 : 4)) % 8 === 7 ? "stone.24" : "stone.4");
export const obsidian: Paint = (x, y, z) => (hash(x >> 1, y >> 1, z >> 1) < 0.25 ? "obsidian.-14" : "obsidian");

/** The bark of a trunk, with its lighter cut on top. */
export function log(model: Model, x: number, y: number, z: number, height = B): void {
  model.box(x, y, z, B, height, B, (i, _j, k) => ((i + k) % 3 === 0 ? "wood.34" : "wood.20"));
  model.box(x + 1, y + height - 1, z + 1, B - 2, 1, B - 2, "plank");
  model.box(x + 3, y + height - 1, z + 3, 2, 1, 2, "plank.16");
}

/** Where a cube of a block stands on the face that shows it: across, and upwards or back. */
export function onFace(x: number, y: number, z: number): [across: number, up: number] {
  if (z === B - 1) return [x, y];
  return x === B - 1 ? [z, y] : [x, z];
}

/** How the finds are spread in a block of ore. */
const SPECKS = ["........", ".##.....", ".##..##.", "........", "..#.....", "..#..##.", ".....##.", "........"];

/** Stone with specks of something better. */
export function ore(model: Model, x: number, y: number, z: number, ink: Material, rock: Ink = "stone"): void {
  model.box(x, y, z, B, B, B, (i, j, k) => {
    const [across, up] = onFace(i - x, j - y, k - z);
    return SPECKS[up][across] === "#" ? ink : rock;
  });
}

export function chest(model: Model, x: number, y: number, z: number, { to = "z", wide = false, open = false }: { to?: "x" | "z"; wide?: boolean; open?: boolean } = {}): void {
  const [width, depth] = [wide ? 15 : 7, 7];
  const box = facing(model, x, y, z, to);
  box(0, 0, 0, width, 4, depth, "wood.-4");
  box(0, 4, 0, width, 1, depth, "wood.45");
  if (open) {
    box(1, 4, 1, width - 2, 1, depth - 2, "dark");
    box(0, 5, 0, width, 7, 2, "wood.-8");
    box(1, 6, 1, width - 2, 5, 1, "wood.40");
  } else {
    box(0, 5, 0, width, 2, depth, "wood.-8");
    box(wide ? 7 : 3, 3, depth, 1, 2, 1, "cloth.-20");
  }
}

export function barrel(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (i, j, k) => (j - y === 1 || j - y === 6 ? "wood.36" : (i + k) % 3 === 0 ? "wood.10" : "wood"));
  model.box(x + 1, y + 7, z + 1, 6, 1, 6, "wood.-14");
  model.box(x + 3, y + 7, z + 3, 2, 1, 2, "dark");
}

export function craftingTable(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (i, j, k) => {
    const [across, forward] = [i - x, k - z];
    const post = (across === 0 || across === 7) && (forward === 0 || forward === 7);
    return post || j - y === 6 ? "wood.24" : "plank";
  });
  model.box(x + 2, y + 2, z + 7, 1, 4, 1, "wood.30").box(x + 5, y + 2, z + 7, 1, 3, 1, "iron").box(x + 4, y + 4, z + 7, 3, 1, 1, "iron");
  model.box(x + 7, y + 2, z + 2, 1, 3, 1, "iron").box(x + 7, y + 2, z + 5, 1, 4, 1, "wood.30");
  model.box(x, y + 7, z, B, 1, B, "wood.10");
  model.box(x + 1, y + 7, z + 1, 6, 1, 6, (i, _j, k) => ((i - x) % 3 === 0 || (k - z) % 3 === 0 ? "wood.30" : "plank"));
}

export function furnace(model: Model, x: number, y: number, z: number, to: "x" | "z" = "z", lit = true): void {
  model.box(x, y, z, B, B, B, cobble);
  const box = facing(model, x, y, z, to);
  model.box(x + 1, y + 7, z + 1, 6, 1, 6, "stone.20");
  box(1, 5, 7, 6, 1, 1, "dark");
  box(1, 1, 7, 6, 3, 1, "dark");
  if (lit) {
    box(2, 1, 7, 4, 1, 1, "lava");
    box(3, 2, 7, 1, 1, 1, "straw");
  }
}

const BOOKS = ["red", "leaf", "water", "wood.10", "purple", "straw.10", "leaf.20", "red.24"] as const;

export function bookshelf(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (i, j, k) => {
    const up = j - y;
    if (up === 0 || up === 4 || up === 7) return "plank";
    return BOOKS[Math.floor(hash(i, up > 4 ? 1 : 0, k, 9) * BOOKS.length)];
  });
}

/** Its book floats above it, open. */
export function enchantingTable(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, 6, B, obsidian);
  model.box(x, y + 4, z, B, 1, B, (i, _j, k) => ((i + k) % 3 ? "red" : "obsidian"));
  model.box(x, y + 5, z, B, 1, B, "red");
  for (const a of [0, 6]) for (const b of [0, 6]) model.box(x + a, y + 4, z + b, 2, 2, 2, "diamond");
  const book = y + 9;
  model.box(x + 1, book, z + 2, 6, 1, 4, "wood.20");
  model.box(x + 1, book + 1, z + 2, 3, 1, 4, "paper").box(x + 5, book + 1, z + 2, 2, 1, 4, "paper");
  model.box(x, book + 1, z + 2, 1, 1, 4, "wood.20").box(x, book + 2, z + 2, 2, 1, 4, "paper").box(x + 6, book + 2, z + 2, 2, 1, 4, "paper");
}

export function anvil(model: Model, x: number, y: number, z: number): void {
  model.box(x + 1, y, z + 1, 6, 2, 6, "slate.24");
  model.box(x + 2, y + 2, z + 2, 4, 1, 4, "slate.30");
  model.box(x + 3, y + 3, z + 2, 2, 2, 4, "slate.34");
  model.box(x, y + 5, z + 1, B, 3, 5, "slate.20");
}

export function grindstone(model: Model, x: number, y: number, z: number): void {
  for (const side of [0, 6]) {
    model.box(x + side, y, z + 3, 2, 4, 2, "wood.20");
    model.box(x + side, y + 3, z + 2, 2, 3, 4, "wood.30");
  }
  model.box(x + 2, y + 2, z + 1, 4, 6, 6, "stone.6").box(x + 2, y + 3, z, 4, 4, 8, "stone.6");
}

export function smithingTable(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (_i, j) => ((j - y) % 3 === 2 ? "wood.44" : "wood.30"));
  model.box(x, y + 6, z, B, 2, B, "slate.26");
  model.box(x + 1, y + 7, z + 1, 6, 1, 6, "slate.14");
}

export function brewingStand(model: Model, x: number, y: number, z: number, potion: Ink = "pink"): void {
  for (const [a, b] of [[0, 1], [0, 5], [5, 3]]) {
    model.box(x + a, y, z + b, 3, 1, 3, "stone.24");
    model.box(x + a, y + 1, z + b, 2, 2, 2, potion);
    model.box(x + a, y + 3, z + b, 1, 2, 1, "glass");
  }
  model.box(x + 3, y, z + 3, 1, 7, 1, "straw");
  model.box(x + 1, y + 5, z + 3, 5, 1, 1, "slate");
}

export function cauldron(model: Model, x: number, y: number, z: number, filling: Material = "water"): void {
  model.box(x, y + 1, z, B, 7, B, "slate.26");
  model.box(x + 1, y + 2, z + 1, 6, 6, 6, null).box(x + 1, y + 2, z + 1, 6, 4, 6, filling);
  for (const a of [0, 6]) for (const b of [0, 6]) model.box(x + a, y, z + b, 2, 1, 2, "slate.26");
}

/** Its slanted top carries an open book. */
export function lectern(model: Model, x: number, y: number, z: number, to: "x" | "z" = "z"): void {
  const box = facing(model, x, y, z, to);
  box(0, 0, 0, B, 1, B, planks);
  box(2, 1, 2, 4, 6, 4, "wood.10");
  for (let step = 0; step < 4; step++) {
    box(0, 7 + step, 6 - step * 2, B, 1, 2, "plank");
    box(1, 8 + step, 6 - step * 2, 6, 1, 2, "paper");
    box(4, 8 + step, 6 - step * 2, 1, 1, 2, "paper.24");
  }
  box(0, 7, 7, B, 2, 1, "plank.10");
}

export function bed(model: Model, x: number, y: number, z: number, along: "x" | "z", ink: Material = "red"): void {
  const box = facing(model, x, y, z, along);
  for (const side of [0, 7]) for (const end of [0, 15]) box(side, 0, end, 1, 1, 1, "plank");
  box(0, 1, 0, B, 1, 16, "plank");
  box(0, 2, 0, B, 2, 16, ink);
  box(0, 2, 0, B, 2, 5, "white");
  box(1, 4, 1, 6, 1, 3, "white");
}

/** A closed or an open door of oak, two blocks high. */
export function oakDoor(model: Model, x: number, y: number, z: number, along: "x" | "z"): void {
  const box = facing(model, x, y, z, along === "x" ? "z" : "x");
  box(0, 0, 0, B, 16, 1, "plank.4");
  box(3, 1, 0, 2, 7, 1, "plank.14");
  for (const pane of [1, 5]) for (const up of [10, 13]) box(pane, up, 0, 2, 2, 1, "glass.20");
  box(6, 7, 1, 1, 1, 1, "dark");
}

export function torch(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 1, 4, 1, "wood").box(x, y + 4, z, 1, 1, 1, "straw");
}

export function lantern(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 3, 1, 3, "slate.34").box(x, y + 1, z, 3, 2, 3, "ore").box(x, y + 3, z, 3, 1, 3, "slate.34").box(x + 1, y + 4, z + 1, 1, 1, 1, "slate.34");
}

/** How high the flames stand, for each cube in the middle of the fire. */
const FLAMES = [[1, 3, 2, 1], [3, 5, 7, 2], [2, 8, 5, 4], [1, 4, 2, 3]];

export function campfire(model: Model, x: number, y: number, z: number): void {
  for (const across of [0, 5]) model.box(x + across, y, z, 3, 2, B, "wood.24");
  for (const across of [0, 5]) model.box(x, y + 1, z + across, B, 2, 3, "wood.14");
  FLAMES.forEach((row, a) => row.forEach((height, b) => model.box(x + 2 + a, y + 2, z + 2 + b, 1, height, 1, (_i, j) => (j < y + 4 ? "straw" : "lava"))));
}

/** Posts and two rails, `blocks` long. Every post stands in the middle of its block. */
export function fence(model: Model, x: number, y: number, z: number, along: "x" | "z", blocks: number): void {
  const box = (from: number, up: number, reach: number, height: number, thick: number) => {
    const across = 4 - Math.ceil(thick / 2);
    return along === "x" ? model.box(x + from, y + up, z + across, reach, height, thick, "plank.6") : model.box(x + across, y + up, z + from, thick, height, reach, "plank.6");
  };
  for (let block = 0; block < blocks; block++) box(block * B + 3, 0, 2, B, 2);
  for (const up of [3, 6]) box(3, up, (blocks - 1) * B + 2, 1, 1);
}

/** A sign on a post, with `lines` of writing. */
export function sign(model: Model, x: number, y: number, z: number, to: "x" | "z" = "z", lines = 2): void {
  const box = facing(model, x, y, z, to);
  box(3, 0, 3, 1, 5, 1, "wood.10");
  wallSign(model, x, y + 5, z + (to === "z" ? 3 : 0) , to, lines, to === "x" ? 3 : 0);
}

export function wallSign(model: Model, x: number, y: number, z: number, to: "x" | "z" = "z", lines = 2, ahead = 0): void {
  const box = facing(model, x + ahead, y, z, to);
  box(0, 0, 0, B, 5, 1, "plank");
  for (let line = 0; line < lines; line++) box(1, 3 - line * 2, 0, line % 2 ? 4 : 6, 1, 1, "wood.40");
}

/** A frame on a wall with an item in it, which `picture` paints, four cubes wide and high. */
export function itemFrame(model: Model, x: number, y: number, z: number, to: "x" | "z", picture: Picture): void {
  const box = facing(model, x, y, z, to);
  box(0, 0, 0, 6, 6, 1, "plank.-14");
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) box(a + 1, b + 1, 0, 1, 1, 1, picture(a, b) ?? "wood.30");
}

export type Picture = (across: number, up: number) => Material | null;

/** An item from rows of letters, the top row first. A dot stays empty. */
export function sprite(rows: readonly string[], inks: Record<string, Material>): Picture {
  return (across, up) => inks[rows[rows.length - 1 - up]?.[across] ?? "."] ?? null;
}

export function pumpkin(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (i, _j, k) => ((i + k) % 3 === 0 ? "ore.14" : "ore")).box(x + 3, y + B, z + 3, 1, 1, 1, "leaf.20");
}

export function melon(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (i, _j, k) => ((i + k) % 3 === 0 ? "leaf.-16" : "leaf.6"));
}

export function hay(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (_i, j) => (j - y === 2 || j - y === 5 ? "red" : "straw.10"));
}

export function tnt(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, B, B, B, (i, j, k) => (j - y > 2 && j - y < 6 ? ((i + k) % 3 ? "white" : "white.40") : "red"));
}

/** A cactus, `blocks` high. */
export function cactus(model: Model, x: number, y: number, z: number, blocks: number): void {
  model.box(x + 1, y, z + 1, 6, blocks * B, 6, (i, j, k) => (i % 2 === 0 && j % 3 === 0 && k % 2 === 0 ? "leaf.-40" : (i + k) % 3 ? "leaf" : "leaf.14"));
}

/** Red and white wool above a counter, as over the stalls of a village. */
export function awning(model: Model, x: number, y: number, z: number, blocks: number, deep: number, cloth: Material): void {
  for (let block = 0; block < blocks; block++) model.box(x + block * B, y, z, B, 4, deep * B, block % 2 ? "white" : cloth);
}

/** A frame of obsidian, four blocks wide and five high, with the portal in it. */
export function netherPortal(model: Model, x: number, y: number, z: number, along: "x" | "z"): void {
  const box = facing(model, x, y, z, along === "x" ? "z" : "x");
  box(0, 0, 0, 4 * B, 5 * B, B, obsidian);
  box(B, B, 0, 2 * B, 3 * B, B, null);
  box(B, B, 3, 2 * B, 3 * B, 2, (i, j, k) => (hash((i + k) >> 1, j >> 2, 3) < 0.35 ? "purple.-22" : "purple"));
}

/** Rails on sleepers, `blocks` long. */
export function rails(model: Model, x: number, y: number, z: number, along: "x" | "z", blocks: number): void {
  const box = facing(model, x, y, z, along);
  for (let tie = 1; tie < blocks * B; tie += 4) box(0, 0, tie, B, 1, 2, "wood.20");
  for (const side of [1, 6]) box(side, 0, 0, 1, 1, blocks * B, "iron");
}

export function minecart(model: Model, x: number, y: number, z: number, along: "x" | "z"): void {
  const box = facing(model, x, y, z, along);
  box(0, 0, 0, B, 5, 10, "slate.14");
  box(1, 1, 1, 6, 4, 8, "slate.40");
  box(1, 2, 1, 6, 3, 8, null);
}

export function boat(model: Model, x: number, y: number, z: number, along: "x" | "z"): void {
  const box = facing(model, x, y, z, along);
  box(0, 0, 0, B, 3, 14, "plank.6");
  box(1, 1, 1, 6, 2, 12, null);
  box(1, 0, 1, 6, 1, 12, "plank.20");
}

/** A redstone lamp. Its light shines through a lattice. */
export function lamp(model: Model, x: number, y: number, z: number, on: boolean): void {
  const [light, lattice] = on ? (["straw", "ore.20"] as const) : (["wood.44", "wood.24"] as const);
  model.box(x, y, z, B, B, B, (i, j, k) => {
    const [across, up] = onFace(i - x, j - y, k - z);
    return across % 7 === 0 || up % 7 === 0 || (across + up) % 7 === 0 || across === up ? lattice : light;
  });
}

/** A lever on a wall that looks along z, three cubes wide. Down is on. */
export function lever(model: Model, x: number, y: number, z: number, on: boolean): void {
  model.box(x, y, z, 3, 4, 1, "slate.20");
  for (let reach = 0; reach < 3; reach++) model.box(x + 1, y + (on ? 1 - reach : 1 + reach), z + 1 + reach, 1, 2, 1, reach === 2 ? "plank.-10" : "wood");
}
