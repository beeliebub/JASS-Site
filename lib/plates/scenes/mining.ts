import { chest } from "../parts/built";
import { LAND, pine, slab } from "../parts/land";
import { warden, wardenFromBehind } from "../parts/people";
import { barrel, fence, goose } from "../parts/things";
import { scene } from "../scene";
import { B, hash, type Model } from "../voxel";

/** Two holes in the same rock face: the narrow one somebody dug the usual way, and the wide one. */
export const tunneller = scene({
  marks: [
    { at: "narrow", side: "left", height: 9, words: "One block. No more." },
    { at: "wide", side: "right", height: 5, words: "3×3, one swing" },
  ],
  build() {
    const hill = (x: number, z: number) => (z < 1 ? 7 : 6) + (x > 5 && z < 2 ? 1 : 0);
    const model = slab(9, 9, 8, (x, z) => (z < 5 ? hill(x, z) : 2), { soil: 1 });
    model.blocks(1, 2, 2, 1, 2, 3, null);
    model.blocks(4, 2, 0, 3, 3, 5, null);
    model.blocks(4, 2, 0, 3, 3, 1, (x, y) => (hash(Math.floor(x / B), Math.floor(y / B), 4) < 0.35 ? "stone.18" : "stone.10"));
    model.blocks(6, 4, 0, 1, 1, 1, "ore");
    model.blocks(2, 3, 4, 1, 1, 1, "stone.10");
    warden(model, B + 1, 2 * B, 4 * B - 2, { low: true, shirt: "water" });
    warden(model, 7 * B + 2, 2 * B, 6 * B, { arms: "hold", tool: "pick" });
    model.box(3 * B + 1, 2 * B, 7 * B + 1, 5, 5, 5, "stone.8");
    model.box(4 * B + 1, 2 * B, 7 * B + 1, 4, 4, 4, "stone");
    model.box(2 * B + 1, 2 * B, 7 * B + 1, 4, 4, 4, "stone");
    return { model, points: { wide: [5.5 * B, 5 * B, 5 * B], narrow: [1.5 * B, 4 * B, 5 * B] } };
  },
});

/** What somebody mines on one side of a ravine flies into their pack on the other side. */
export const telekinesis = scene({
  marks: [
    { at: "drop", side: "right", height: 7, words: "Into the pack" },
    { at: "lava", side: "left", height: 97, words: "Not down there" },
  ],
  build() {
    const inRavine = (x: number, z: number) => x >= (z > 6 ? 4 : 3) && x < 6;
    const heightAt = (x: number, z: number) => {
      if (inRavine(x, z)) return 1;
      if (x >= 6) return 4;
      return z < 3 && x < 2 ? 7 : 6;
    };
    const model = slab(9, 9, 8, heightAt, { soil: 1, top: (x, z) => (inRavine(x, z) ? "lava" : "grass") });
    for (const [x, y, z] of [[2, 5, 3], [2, 4, 3], [2, 4, 4]]) model.blocks(x, y, z, 1, 1, 1, null);
    for (const [x, y, z] of [[2, 3, 5], [2, 4, 2], [2, 2, 3], [2, 3, 1], [3, 3, 7]]) model.blocks(x, y, z, 1, 1, 1, "ore");
    model.box(3 * B + 2, 5 * B + 3, 4 * B, 5, 5, 5, "ore");
    model.box(4 * B + 3, 6 * B + 2, 4 * B, 4, 4, 4, "stone");
    model.box(5 * B + 4, 6 * B + 3, 4 * B + 1, 4, 4, 4, "ore");
    model.box(6 * B + 4, 6 * B + 1, 4 * B + 1, 3, 3, 3, "stone");
    wardenFromBehind(model, 7 * B + 1, 4 * B, 4 * B - 1);
    pine(model, B, 6 * B, 5 * B, { tiers: 3, radius: 5, trunk: 3 });
    return { model, points: { drop: [5 * B + 6, 6 * B + 7, 4 * B + 3], lava: [4 * B, B, 8 * B] } };
  },
});

/** A quarry behind a gate. Nearly everything has to wait outside. */
export const quarry = scene({
  build() {
    const model = slab(11, 11, 8, (x, z) => 2 + terrace(x, z), {
      soil: (x, z) => (terrace(x, z) === 0 || terrace(x, z) === TERRACES ? 1 : 0),
      top: (x, z) => (terrace(x, z) === TERRACES || z > 6 || x > 8 ? (x === 6 && z > 6 ? "path" : "grass") : "stone"),
    });
    for (const [x, y, z, ink] of [[3, 2, 4, "ore"], [2, 3, 5, "ore"], [5, 3, 2, "red"], [7, 2, 3, "ore"], [1, 4, 3, "water"], [6, 4, 1, "ore"]] as const) model.blocks(x, y, z, 1, 1, 1, ink);
    gate(model, 5 * B, LAND, 8 * B);
    warden(model, 6 * B, LAND, 5 * B - 2, { arms: "raise", tool: "pick" });
    leftOutside(model);
    return { model, points: {} };
  },
});

const TERRACES = 4;

/** Height of the terrace a block belongs to. They step up toward the back corner. */
function terrace(x: number, z: number): number {
  return z > 6 || x > 8 ? 0 : Math.max(0, TERRACES - Math.min(x, z));
}

/** Two posts, a beam, and a sign with a pick. */
function gate(model: Model, x: number, y: number, z: number): void {
  const width = 3 * B;
  for (const post of [0, width - 2]) model.box(x + post, y, z, 2, 23, 2, "wood");
  model.box(x - 2, y + 20, z, width + 4, 2, 2, "wood.-10");
  model.box(x + 4, y + 11, z + 1, 10, 9, 1, "straw");
  model.box(x + 8, y + 12, z + 2, 1, 6, 1, "wood.20");
  model.box(x + 5, y + 17, z + 2, 8, 1, 1, "dark");
  for (const tip of [5, 12]) model.box(x + tip, y + 16, z + 2, 1, 1, 1, "dark");
  fence(model, 0, y, z, { along: "x", length: x + 1 });
  fence(model, x + width - 1, y, z, { along: "x", length: 3 * B + 1 });
}

/** Whatever may not come along. */
function leftOutside(model: Model): void {
  chest(model, 2, LAND, 9 * B);
  barrel(model, 2 * B + 4, LAND, 9 * B + 3);
  goose(model, 9 * B - 2, LAND, 9 * B + 1);
}
