import { sign } from "../parts/blocks";
import { flower, oak, shortGrass } from "../parts/land";
import { chicken } from "../parts/mobs";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B, hash, Model } from "../voxel";

/** Where the world stops: the path runs out over nothing, and the sign knows no more either. */
export const edge: Scene = {
  build() {
    const model = new Model(11, 11, 9);
    const land = 4 * B;
    const endAt = [6, 7, 7, 8, 10, 10, 9, 8, 7];
    endAt.forEach((end, z) => {
      for (let x = 0; x < end; x++) {
        const left = end - x;
        for (let y = Math.max(0, 3 - left); y < 3; y++) model.blocks(x, y, z, 1, 1, 1, hash(x, y, z) < 0.2 ? "stone.9" : "stone");
        model.blocks(x, 3, z, 1, 1, 1, "soil");
        const cover = z === 4 ? "path" : "grass";
        model.box(x * B, land - 1, z * B, B, 1, B, cover);
        if (cover === "grass") model.box(x * B, land - 2, z * B, B, 1, B, (i, _j, k) => (hash(i, 2, k) < 0.55 ? "grass" : "soil"));
      }
    });
    oak(model, 2, land, 2, { trunk: 2 });
    sign(model, 6 * B, land, 3 * B - 2, "z", 2);
    player(model, 9 * B - 2, land, 4 * B + 4, { to: "x", shirt: "red" });
    shortGrass(model, 5, land, 6);
    flower(model, 3, land, 7, "red");
    return { model };
  },
};

/** Somebody waves goodbye at the end of every page. They stand behind the crest of the turf, which hides their feet. */
export const goodbye: Scene = {
  look: { padding: 2 },
  build() {
    const model = new Model(9, 7, 9);
    // A line across the picture from the lower left to the upper right.
    oak(model, 2, 0, 6, { trunk: 3 });
    player(model, 5 * B + 4, 0, 3 * B + 4, { arms: "up", shirt: "red" });
    chicken(model, 7 * B, 2, 2 * B, "z");
    return { model };
  },
};
