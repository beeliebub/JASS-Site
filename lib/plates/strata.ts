import { fillFor, inkOf, LEFT, SUN, TOP, type Material } from "./inks";
import { B, hash, Model } from "./voxel";

/**
 * The ground every page ends on: turf and soil, made of the same blocks as in the drawings, cut through and seen from
 * the front. It repeats, so it fills any width without being stretched. What lies below is the footer itself.
 */

/** The size of a small cube in pixels. */
const CUBE = 2.25;
/** The part that repeats, in blocks. */
const WIDTH = 60;
const HEIGHT = 6;

export type Strata = {
  /** The part that repeats: content for a <pattern> of this size. */
  tile: string;
  width: number;
  height: number;
};

let kept: Strata | undefined;

export function drawStrata(): Strata {
  kept ??= { tile: inkPaths(cutThrough()), width: WIDTH * B * CUBE, height: HEIGHT * B * CUBE };
  return kept;
}

/** The materials of the cut face, `cut[y][x]`. */
type Cut = (Material | null)[][];

function cutThrough(): Cut {
  const model = new Model(WIDTH, HEIGHT, 1);
  for (let x = 0; x < WIDTH; x++) {
    const bottom = 3 + (hash(x >> 1, 21) < 0.45 ? 1 : 0) + (hash(x, 4) < 0.12 ? 1 : 0); // the soil ends in steps
    model.blocks(x, bottom, 0, 1, HEIGHT - bottom, 1, "soil");
    for (let i = x * B; i < (x + 1) * B; i++) {
      const hangs = 2 + Math.floor(hash(i, 2) * 3);
      model.box(i, HEIGHT * B - hangs, 0, 1, hangs, 1, "grass");
      const pebble = HEIGHT * B - 7 - Math.floor(hash(i, 8) * 14);
      if (hash(i, 7) < 0.2 && pebble >= bottom * B) model.box(i, pebble, 0, 1, 1, 1, "soil.14");
    }
  }
  return Array.from({ length: HEIGHT * B }, (_row, y) => Array.from({ length: WIDTH * B }, (_cube, x) => model.materials[model.at(x, y, 0)]));
}

const top = (cut: Cut, y: number): number => (cut.length - y) * CUBE;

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
    const fill = fillFor(material, inkOf(material) === "soil" ? LEFT : TOP, SUN);
    const d = list.map(({ x, y, width, height }) => `M${x * CUBE} ${top(cut, y)}v${-height * CUBE}h${width * CUBE}v${height * CUBE}z`).join("");
    return `<path fill="${fill}" d="${d}"/>`;
  }).join("");
}
