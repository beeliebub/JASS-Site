import { fillFor, inkOf, LEFT, SUN, TOP, type Ink, type Material } from "./inks";
import { B, hash, Model } from "./voxel";

/**
 * The ground every page ends on: turf and soil, made of the same blocks as in the drawings, cut through and seen from
 * the front. It repeats, so it fills any width without being stretched. What lies below is the footer itself: rock,
 * drawn as dashes that get fewer.
 */

/** The size of a small cube in pixels. */
const CUBE = 3;
/** The part that repeats, in blocks. */
const WIDTH = 100;
const HEIGHT = 6;
/** Rows of small cubes above the ground, for the tufts. */
const SKY = 2;

export type Strata = {
  /** The part that repeats: content for a <pattern> of this size. */
  tile: string;
  width: number;
  height: number;
};

let kept: Strata | undefined;

export function drawStrata(): Strata {
  kept ??= { tile: tilePaths(), width: WIDTH * B * CUBE, height: (HEIGHT * B + SKY) * CUBE };
  return kept;
}

/** The materials of the cut face, `cut[y][x]`. */
type Cut = (Material | null)[][];

function tilePaths(): string {
  const cut = cutThrough();
  return `<path class="rock" d="${rockDashes(cut)}"/>${inkPaths(cut)}${penPaths(cut)}${soilPebbles(cut)}${turfTufts(cut)}`;
}

function cutThrough(): Cut {
  const model = new Model(WIDTH, HEIGHT + 1, 1);
  for (let x = 0; x < WIDTH; x++) {
    const bottom = 3 + (hash(x >> 1, 21) < 0.45 ? 1 : 0) + (hash(x, 4) < 0.12 ? 1 : 0); // the soil ends in steps
    model.blocks(x, bottom, 0, 1, HEIGHT - bottom, 1, "soil");
    model.box(x * B, HEIGHT * B - 2, 0, B, 2, 1, "grass");
  }
  return Array.from({ length: HEIGHT * B + SKY }, (_row, y) => Array.from({ length: WIDTH * B }, (_cube, x) => model.materials[model.at(x, y, 0)]));
}

const isRock = (ink: Ink | "ghost"): boolean => ink === "soil" || ink === "stone" || ink === "slate";
const top = (cut: Cut, y: number): number => (cut.length - y) * CUBE;
const inkAt = (cut: Cut, x: number, y: number): Ink | "ghost" | null => {
  const material = cut[y]?.[x] ?? null;
  return material && inkOf(material);
};

/** Calls `visit` for every stretch of equal values. */
function forEachRun<Value>(length: number, valueAt: (i: number) => Value, visit: (value: Value, start: number, length: number) => void): void {
  for (let start = 0, end; start < length; start = end) {
    const value = valueAt(start);
    end = start + 1;
    while (end < length && valueAt(end) === value) end++;
    visit(value, start, end - start);
  }
}

function inkPaths(cut: Cut): string {
  type Box = { x: number; y: number; width: number; height: number };
  const boxes = new Map<Material, Box[]>();
  cut.forEach((row, y) => forEachRun(row.length, (x) => row[x], (material, x, width) => {
    if (!material) return;
    const list = boxes.get(material) ?? [];
    boxes.set(material, list);
    const below = list.find((box) => box.x === x && box.width === width && box.y + box.height === y);
    if (below) below.height++;
    else list.push({ x, y, width, height: 1 });
  }));
  return [...boxes].map(([material, list]) => {
    const fill = fillFor(material, isRock(inkOf(material)) ? LEFT : TOP, SUN);
    const d = list.map(({ x, y, width, height }) => `M${x * CUBE} ${top(cut, y)}v${-height * CUBE}h${width * CUBE}v${height * CUBE}z`).join("");
    return `<path fill="${fill}" d="${d}"/>`;
  }).join("");
}

/** The outline against the sky, the line between turf and soil, and the light on the edge of the turf. */
function penPaths(cut: Cut): string {
  const pens = { pc: "", pa: "", pe: "" };
  const penBetween = (a: Ink | "ghost" | null, b: Ink | "ghost" | null): "pc" | "pa" | null => {
    if (a === b) return null;
    if (a && b) return isRock(a) && isRock(b) ? null : "pc";
    const there = a ?? b;
    return there && !isRock(there) ? "pa" : null;
  };
  for (let y = 1; y <= cut.length; y++) {
    forEachRun(cut[0].length, (x) => penBetween(inkAt(cut, x, y - 1), inkAt(cut, x, y)), (pen, x, length) => {
      if (pen) pens[pen] += `M${x * CUBE} ${top(cut, y)}h${length * CUBE}`;
    });
  }
  for (let x = 1; x < cut[0].length; x++) {
    forEachRun(cut.length, (y) => penBetween(inkAt(cut, x - 1, y), inkAt(cut, x, y)), (pen, y, length) => {
      if (pen) pens[pen] += `M${x * CUBE} ${top(cut, y)}v${-length * CUBE}`;
    });
  }
  cut.forEach((row, y) => forEachRun(row.length, (x) => inkAt(cut, x, y) === "grass" && !inkAt(cut, x, y + 1), (isEdge, x, length) => {
    if (isEdge) pens.pe += `M${x * CUBE + 2} ${top(cut, y + 1) + 2}h${length * CUBE - 4}`;
  }));
  const paths = Object.entries(pens).map(([pen, d]) => (d ? `<path class="${pen}" d="${d}"/>` : ""));
  return `<g class="pl">${paths.join("")}</g>`;
}

function soilPebbles(cut: Cut): string {
  let d = "";
  for (let x = 0; x < cut[0].length; x++) {
    for (let y = 0; y < cut.length; y++) {
      if (inkAt(cut, x, y) === "soil" && hash(x, y, 7) < 0.07) d += `M${(x + 0.5) * CUBE} ${top(cut, y) - CUBE / 2}h.01`;
    }
  }
  return `<path class="md" d="${d}"/>`;
}

function turfTufts(cut: Cut): string {
  let d = "";
  for (let block = 0; block < WIDTH; block++) {
    const x = block * B + Math.floor(hash(block, 3) * 5);
    if (hash(block, 9) < 0.45) d += `M${x * CUBE} ${top(cut, HEIGHT * B)}v-5m-3 5l-2-3.5m8 3.5l2-3.5`;
  }
  return `<path class="mt" d="${d}"/>`;
}

/** Dashes where the soil has ended, fewer and fewer toward the bottom. */
function rockDashes(cut: Cut): string {
  let d = "";
  for (let y = 3; y < 4 * B; y += 3) {
    for (let x = 0; x < cut[0].length; x += 3) {
      const touchesSoil = inkAt(cut, x, y) || inkAt(cut, x + 5, y) || inkAt(cut, x, y + 1);
      if (!touchesSoil && hash(x, y, 5) < 0.05 + (y / (4 * B)) * 0.2) d += `M${x * CUBE} ${top(cut, y)}h${hash(x, y, 6) < 0.5 ? 9 : 15}`;
    }
  }
  return d;
}
