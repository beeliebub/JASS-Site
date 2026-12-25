import type { Scene } from "../../scene";
import { B, Model } from "../../voxel";
import { cutaway } from "./below";
import { heightMap, LEVEL, pathsAndBridge, SIZE, terrain, trees, TURF } from "./land";
import {
  animals, bellAndSigns, campAndSummit, enchantingSquare, homestead, jettyAndBoat, lampsAndLevers, library, marketPlace, portalAndLedge,
  quarry, skyIsland, whackAnAndrew,
} from "./places";

/**
 * The whole server as one block cut out of the world, with the entries of the wiki to be found in it. A subject that
 * gets a place here also needs a point below, its name in WORLD_PLACES (names.ts), and a line in plates.css.
 */
export const world: Scene = {
  look: { scale: 2 },
  build() {
    const model = new Model(SIZE, LEVEL + 17, SIZE);
    const heights = heightMap();
    terrain(model, heights);
    pathsAndBridge(model);
    enchantingSquare(model);
    bellAndSigns(model);
    portalAndLedge(model);
    homestead(model);
    marketPlace(model);
    lampsAndLevers(model);
    whackAnAndrew(model);
    quarry(model);
    animals(model);
    library(model);
    jettyAndBoat(model);
    campAndSummit(model, heights);
    trees(model, heights);
    skyIsland(model);
    cutaway(model);
    return {
      model,
      points: {
        travel: [2 * B, TURF + 5 * B, 16 * B + 4],
        gems: [15 * B + 4, TURF + 13, 16 * B + 4],
        market: [21 * B, TURF + 3 * B + 4, 16 * B],
        quarry: [18 * B, TURF - B, 27 * B],
        help: [10 * B + 4, TURF + 12, 20 * B + 4],
        tunneller: [30 * B, 4.4 * B, 8 * B],
        efficacy: [25 * B + 4, TURF + 6, 5 * B],
        telekinesis: [30 * B, 4.3 * B, 15 * B],
        shield: [28 * B + 4, TURF + 8, 2 * B],
        hammer: [26 * B + 4, TURF + 16, 24 * B + 4],
        sliders: [26 * B + 4, TURF + 16, 20 * B + 4],
        island: [4 * B, TURF + 10 * B, 26 * B],
        creatures: [27 * B, TURF + 10, 28 * B + 4],
        spawn: [18 * B + 4, TURF + 28, 21 * B + 4],
        camp: [4 * B, TURF + 6, 13 * B + 4],
      },
    };
  },
};
