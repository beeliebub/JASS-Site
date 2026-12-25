import { drawPlate, type DrawingName } from "./index";
import { SCENES } from "./scenes";

/**
 * Draws everything once, so that no visitor has to wait for a first drawing. Meant to run right after the server has
 * started. One scene at a time, and visitors get their turn between two of them. It never fails: a drawing that can't
 * be made here is made, or fails, when a page asks for it.
 */
export async function drawAllPlates(): Promise<void> {
  for (const name of Object.keys(SCENES) as DrawingName[]) {
    await new Promise((resolve) => setImmediate(resolve));
    try {
      drawPlate(name);
    } catch (error) {
      console.error(`The drawing "${name}" could not be made.`, error);
    }
  }
}
