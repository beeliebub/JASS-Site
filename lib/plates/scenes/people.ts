import type { Ink } from "../inks";
import { LAND, meadow } from "../parts/land";
import { warden } from "../parts/people";
import { scene } from "../scene";
import { B, type Model } from "../voxel";

/** One has a lot to say. The other one has an answer. */
export const chat = scene({
  build() {
    const model = meadow(10, 9, 9);
    warden(model, B + 4, LAND, 6 * B, { arms: "wave" });
    bubble(model, 3, LAND + 19, 6 * B, 35, 18, "white", [27, 24, 29, 14]);
    warden(model, 7 * B + 4, LAND, 2 * B + 4, { hat: null, shirt: "red", legs: "dark" });
    bubble(model, 7 * B + 3, LAND + 18, 2 * B + 4, 14, 9, "straw", [4]);
    return { model, points: {} };
  },
});

/** A speech bubble that faces the viewer, with a tail at its lower left. */
function bubble(model: Model, x: number, y: number, z: number, width: number, height: number, ink: Ink, lines: readonly number[]): void {
  model.box(x + 2, y, z, width - 4, height, 3, ink);
  model.box(x + 1, y + 1, z, width - 2, height - 2, 3, ink);
  model.box(x, y + 2, z, width, height - 4, 3, ink);
  model.box(x + 6, y - 2, z, 4, 2, 3, ink);
  model.box(x + 6, y - 4, z, 2, 2, 3, ink);
  lines.forEach((length, i) => model.box(x + 3, y + height - 4 - i * 4, z + 2, length, 2, 1, i === 0 ? "dark" : "stone.10"));
}
