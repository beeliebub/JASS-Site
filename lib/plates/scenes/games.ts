import { andrewInHole } from "../parts/andrew";
import { LAND, meadow, oak } from "../parts/land";
import { warden } from "../parts/people";
import { barrel, disc } from "../parts/things";
import { scene } from "../scene";
import { B, type Model } from "../voxel";

/** Nine holes, and out of all of them comes the same Andrew. */
export const hammer = scene({
  marks: [
    { at: "andrew", side: "left", height: 9, words: "Andrew" },
    { at: "another", side: "right", height: 9, words: "Also Andrew" },
  ],
  build() {
    const model = meadow(9, 9, 8);
    model.box(5, LAND, 5, 36, 5, 36, "wood");
    model.box(6, LAND + 4, 6, 34, 1, 34, "grass.-8");
    const hole = (i: number) => [7 + (i % 3) * 11, 7 + Math.floor(i / 3) * 11] as const;
    const heights = [16, 0, 13, 0, 7, 0, 14, 0, 0];
    heights.forEach((height, i) => andrewInHole(model, hole(i)[0], LAND, hole(i)[1], 9, height, height > 13));
    warden(model, 7 * B + 5, LAND, 5 * B + 2, { arms: "raise", tool: "hammer" });
    return { model, points: { andrew: [hole(0)[0] + 4, LAND + 14, hole(0)[1] + 6], another: [hole(2)[0] + 6, LAND + 11, hole(2)[1] + 4] } };
  },
});

/** Every arrow has hit something. */
export const target = scene({
  build() {
    const model = meadow(9, 9, 8);
    const [x, z, radius] = [4 * B, B + 2, 11];
    for (const leg of [-9, 7]) model.box(x + leg, LAND, z - 2, 2, 20, 2, "wood");
    disc(model, [x, LAND + 15, z], radius, 3, "z", (fromMiddle) => (["straw", "red", "white", "red", "white"] as const)[Math.min(4, Math.floor(fromMiddle / 2.3))]);
    oak(model, 8 * B - 1, LAND, 2 * B, { radius: 6, trunk: 7, crown: 7 });
    barrel(model, B + 1, LAND, 4 * B);
    for (const [a, up, b] of [[8 * B - 3, 19, 3 * B], [x - 8, 8, z + 3], [B + 1, 8, 5 * B - 2], [x + 4, 1, 4 * B], [x - 6, 1, 5 * B]]) arrow(model, a, LAND + up, b);
    warden(model, 5 * B, LAND, 7 * B, { arms: "up" });
    arrow(model, 5 * B + 2, LAND + 13, 7 * B + 1);
    return { model, points: {} };
  },
});

/** It flew along -z, so the feathers point to the viewer. */
function arrow(model: Model, x: number, y: number, z: number): void {
  model.box(x, y, z, 1, 1, 7, "wood");
  model.box(x, y, z + 5, 1, 2, 2, "white");
}
