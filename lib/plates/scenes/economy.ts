import type { Material } from "../inks";
import { LAND, meadow, pine } from "../parts/land";
import { gooseWithLoaf, stall } from "../parts/market";
import { warden } from "../parts/people";
import { barrel, disc } from "../parts/things";
import { scene } from "../scene";
import { B, type Model } from "../voxel";

/** Business is good. One customer doesn't pay. */
export const market = scene({
  build() {
    const model = meadow(9, 9, 8);
    const [x, z, width] = [B, B, 36];
    stall(model, x, LAND, z, { width, goods: ["red", "leaf", "ore"] });
    warden(model, x + 19, LAND, z + 9, { arms: "wave" });
    warden(model, x + 3, LAND, 6 * B + 3, { hat: null, shirt: "water", arms: "wave", to: "x" });
    gooseWithLoaf(model, 6 * B + 2, LAND, 7 * B - 2);
    return { model, points: {} };
  },
});

/** Every step is higher than the one before. */
export const ranks = scene({
  build() {
    const model = meadow(9, 9, 10);
    const steps: { rise: number; ink: Material }[] = [
      { rise: 2, ink: "soil" }, { rise: 3, ink: "wood.10" }, { rise: 5, ink: "slate" }, { rise: 8, ink: "white.8" }, { rise: 12, ink: "straw" },
    ];
    let top = LAND;
    let front = 7 * B + 1;
    for (const { rise, ink } of steps) {
      top += rise;
      front -= 7;
      model.box(2 * B, LAND, 4, 4 * B + 2, top - LAND, front + 7 - 4, ink);
    }
    model.box(4 * B, top, 7, 1, 17, 1, "wood");
    model.box(4 * B + 1, top + 9, 7, 10, 7, 1, "red");
    model.box(4 * B + 9, top + 11, 7, 2, 3, 1, null);
    warden(model, 3 * B + 5, LAND + 10, 4 * B + 2, { arms: "up", pack: true });
    pine(model, 8 * B - 2, LAND, 2 * B, { tiers: 3, radius: 5, trunk: 3 });
    return { model, points: {} };
  },
});

/** The wheel has taken everything but the hat. */
export const casino = scene({
  build() {
    const model = meadow(9, 9, 8);
    const [x, z] = [3 * B + 3, 3 * B + 3];
    disc(model, [x, LAND, z], 6, 5, "y", "wood.14");
    disc(model, [x, LAND + 5, z], 17, 3, "y", "wood");
    disc(model, [x, LAND + 8, z], 17, 1, "y", (fromMiddle, across, up) => wheel(fromMiddle, across, up));
    disc(model, [x, LAND + 9, z], 17, 1, "y", (fromMiddle) => (fromMiddle > 15.4 ? "wood.-10" : null));
    disc(model, [x, LAND + 9, z], 3, 3, "y", "straw");
    model.box(x + 8, LAND + 9, z + 7, 2, 2, 2, "white");
    ([["red", 3], ["water", 5], ["red", 2]] as const).forEach(([ink, chips], pile) => {
      for (let chip = 0; chip < chips; chip++) disc(model, [7 * B + 3, LAND + chip * 2, B + 1 + pile * 10], 4, 2, "y", chip % 2 ? "white" : ink);
    });
    inABarrel(model, 6 * B + 3, LAND, 7 * B);
    return { model, points: {} };
  },
});

function wheel(fromMiddle: number, across: number, up: number): Material {
  const turn = ((Math.atan2(up, across) / Math.PI + 1) / 2) * 16;
  if (fromMiddle < 7) return "wood.-16";
  return Math.floor(turn) % 2 ? "red" : "dark";
}

function inABarrel(model: Model, x: number, y: number, z: number): void {
  for (const leg of [-2, 1]) model.box(x + leg, y, z - 1, 1, 3, 2, "skin");
  barrel(model, x, y + 2, z, 4, 8);
  model.box(x - 1, y + 10, z - 1, 3, 4, 2, "skin");
  for (const arm of [-3, 3]) model.box(x + arm, y + 10, z - 1, 1, 6, 2, "skin");
  model.box(x - 3, y + 10, z - 1, 7, 2, 2, "skin");
  model.box(x - 2, y + 14, z - 2, 5, 1, 4, "straw");
  model.box(x - 1, y + 15, z - 1, 3, 2, 2, "straw");
}
