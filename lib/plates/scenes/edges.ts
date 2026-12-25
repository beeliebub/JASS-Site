import { signArm } from "../parts/built";
import { pine } from "../parts/land";
import { warden } from "../parts/people";
import { scene } from "../scene";
import { B, hash, Model } from "../voxel";

/** Where the drawing stops: the path runs out on a spit of land, the next blocks are only penciled in. */
export const edge = scene({
  build() {
    const model = new Model(14, 11, 9);
    spitOfLand(model);
    for (const [x, z] of [[9, 4], [9, 5], [10, 4], [10, 5], [11, 4], [12, 5], [13, 4]]) model.blocks(x, 3, z, 1, 1, 1, "ghost");
    model.box(8 * B, 0, 7 * B, 4, 4, 4, "soil"); // broken off
    model.box(9 * B + 2, 0, 8 * B - 2, 5, 5, 5, "stone");
    const land = 4 * B;
    const [x, z] = [5 * B + 2, 3 * B + 3];
    model.box(x, land, z, 2, 23, 2, "wood");
    model.box(x - 1, land, z - 1, 4, 2, 4, "stone.10");
    signArm(model, x + 2, land + 17, z, { along: "x", length: 13 });
    signArm(model, x, land + 11, z, { along: "x", length: 13, back: true });
    warden(model, 8 * B - 3, land, 4 * B + 3, { to: "x", pack: true });
    pine(model, B + 1, land, B, { tiers: 5, radius: 6, trunk: 3 });
    pine(model, 2 * B + 4, land, 7 * B + 4, { tiers: 3, radius: 5, trunk: 3 });
    pine(model, 4 * B - 2, land, B - 1, { tiers: 3, radius: 4, trunk: 3 });
    return { model, points: {} };
  },
});

function spitOfLand(model: Model): void {
  const endAt = [5, 6, 6, 7, 9, 9, 8, 7, 6];
  endAt.forEach((end, z) => {
    for (let x = 0; x < end; x++) {
      const brokenOff = x === end - 1 && (z === 2 || z === 6 || z === 7);
      const height = brokenOff ? 3 : 4;
      for (let y = 0; y < height - 1; y++) model.blocks(x, y, z, 1, 1, 1, hash(x, y, z) < 0.15 ? "stone.9" : "stone");
      model.blocks(x, height - 1, z, 1, 1, 1, "soil");
      model.box(x * B, height * B - 1, z * B, B, 1, B, z >= 4 && z <= 5 ? "path" : "grass");
    }
  });
}

/** Somebody waves goodbye at the end of every page. They stand behind the crest of the turf, which hides their feet. */
export const goodbye = scene({
  look: { padding: 2 },
  build() {
    const model = new Model(12, 6, 12);
    // A line across the picture from the lower left to the upper right.
    const along = (k: number, back = 0) => [k - back, 0, 68 - k - back] as const;
    pine(model, ...along(9), { tiers: 5, radius: 7, trunk: 3 });
    pine(model, ...along(22), { tiers: 3, radius: 5, trunk: 3 });
    warden(model, ...along(38, 4), { arms: "wave" });
    pine(model, ...along(60), { tiers: 4, radius: 6, trunk: 3 });
    return { model, points: {} };
  },
});
