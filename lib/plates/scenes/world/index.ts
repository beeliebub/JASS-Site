import { scene } from "../../scene";
import { B, Model } from "../../voxel";
import { cutaway } from "./below";
import { heightMap, LEVEL, pathsAndBridge, SIZE, terrain, trees, TURF } from "./land";
import {
  campAndSummit, homestead, jettyAndBoat, marketPlace, openBook, quarry, runawaySnail, signpost, skyIsland,
  squareWithMonument, twoDoors, whackAnAndrew,
} from "./places";

/**
 * The whole server as one block cut out of the world, with the entries of the wiki to be found in it. A subject that
 * gets a place here also needs a point below, its name in WORLD_PLACES (names.ts), and a line in plates.css.
 */
export const world = scene({
  look: { scale: 2.6, joints: 0.22, tufts: 0.16, hatch: 2.6 },
  build() {
    const model = new Model(SIZE, LEVEL + 16, SIZE);
    const heights = heightMap();
    terrain(model, heights);
    pathsAndBridge(model);
    squareWithMonument(model);
    signpost(model);
    twoDoors(model);
    homestead(model);
    marketPlace(model);
    whackAnAndrew(model);
    quarry(model);
    runawaySnail(model);
    openBook(model);
    jettyAndBoat(model);
    campAndSummit(model, heights);
    trees(model, heights);
    skyIsland(model);
    cutaway(model);
    return {
      model,
      points: {
        travel: [B + 4, TURF + 19, 18 * B],
        gems: [17 * B + 1, TURF + 32, 17 * B + 2],
        market: [20 * B + 2, TURF + 28, 14 * B],
        quarry: [19 * B, TURF + 17, 24 * B + 2],
        help: [9 * B + 6, TURF + 2, 20 * B + 1],
        tunneller: [29 * B + 5, 3.2 * B, 7 * B],
        efficacy: [26 * B, TURF, 6 * B + 2],
        telekinesis: [29 * B + 4, 4.1 * B, 15 * B],
        shield: [28 * B + 4, TURF + 9, B],
        hammer: [24 * B, TURF + 4, 26 * B + 5],
        sliders: [27 * B, TURF + 15, 11 * B + 4],
        island: [5 * B - 3, TURF + 11 * B, 26 * B],
        creatures: [27 * B, TURF + 8, 29 * B],
        spawn: [18 * B + 2, TURF + 17, 21 * B + 2],
        camp: [5 * B, TURF + 5, 13 * B],
      },
    };
  },
});
