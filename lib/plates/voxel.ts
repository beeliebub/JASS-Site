import type { Material } from "./inks";

/**
 * What a drawing is built from: small cubes, eight along each edge of a block, so that one is two pixels of the game.
 * All measurements in the scenes are in small cubes. `x` runs to the lower right of the picture, `z` to the lower left,
 * `y` up.
 */
export const B = 8;

export type Point = readonly [x: number, y: number, z: number];

/** What fills a box: one material, nothing (which cuts a hole), or a choice for every single cube. */
export type Paint = Material | null | ((x: number, y: number, z: number) => Material | null);

/**
 * A number from 0 to 1 that depends only on the place. It stands in for chance: the same scene always gives the same
 * drawing, so the server and the browser agree on it and it can be kept.
 */
export function hash(a: number, b = 0, c = 0, d = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A box of space, filled cube by cube. */
export class Model {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  /** One number per cube: its place in `materials`, or 0 for air. */
  readonly cells: Uint8Array;
  readonly materials: (Material | null)[] = [null];
  private readonly places = new Map<Material, number>();

  /** The size in blocks. */
  constructor(width: number, height: number, depth: number) {
    this.width = width * B;
    this.height = height * B;
    this.depth = depth * B;
    this.cells = new Uint8Array(this.width * this.height * this.depth);
  }

  index(x: number, y: number, z: number): number {
    return x + this.width * (z + this.depth * y);
  }

  /** The number of the material at a place, 0 for air and for everything outside. */
  at(x: number, y: number, z: number): number {
    const outside = x < 0 || y < 0 || z < 0 || x >= this.width || y >= this.height || z >= this.depth;
    return outside ? 0 : this.cells[this.index(x, y, z)];
  }

  /** Fills a box: its lowest corner, then its size along x, upwards and along z. Whatever lies outside is left out. */
  box(x: number, y: number, z: number, width: number, height: number, depth: number, paint: Paint): this {
    const { cells } = this;
    const [fromX, fromY, fromZ] = [Math.max(0, x), Math.max(0, y), Math.max(0, z)];
    const [toX, toY, toZ] = [Math.min(this.width, x + width), Math.min(this.height, y + height), Math.min(this.depth, z + depth)];
    if (typeof paint === "function") {
      for (let j = fromY; j < toY; j++) {
        for (let k = fromZ; k < toZ; k++) for (let i = fromX; i < toX; i++) cells[this.index(i, j, k)] = this.place(paint(i, j, k));
      }
      return this;
    }
    const place = this.place(paint);
    for (let j = fromY; j < toY; j++) {
      for (let k = fromZ; k < toZ; k++) {
        const row = this.index(0, j, k);
        for (let i = fromX; i < toX; i++) cells[row + i] = place;
      }
    }
    return this;
  }

  /** The same as `box`, measured in whole blocks. */
  blocks(x: number, y: number, z: number, width: number, height: number, depth: number, paint: Paint): this {
    return this.box(x * B, y * B, z * B, width * B, height * B, depth * B, paint);
  }

  /** Takes one material out again, wherever it is. */
  remove(material: Material): void {
    const place = this.place(material);
    for (let i = 0; i < this.cells.length; i++) if (this.cells[i] === place) this.cells[i] = 0;
  }

  private place(material: Material | null): number {
    if (material === null) return 0;
    const known = this.places.get(material);
    if (known !== undefined) return known;
    const place = this.materials.push(material) - 1;
    this.places.set(material, place);
    return place;
  }
}
