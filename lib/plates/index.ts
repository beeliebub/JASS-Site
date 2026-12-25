import { draw, type Drawing, type Look } from "./draw";
import type { FieldMark } from "./scene";
import { SCENES, type DrawingName } from "./scenes";

export type { DrawingName } from "./scenes";
export type { Drawing as Plate } from "./draw";
export type { FieldMark } from "./scene";
export { WORLD_PLACES, type PlateName } from "./names";

/** The look of a plate. A scene may differ from it, see `look` in scene.ts. */
const PLATE_LOOK: Look = { scale: 5, padding: 6, joints: 0.3, tufts: 0.3, hatch: 2.7 };

/** Stands where the id goes, until somebody asks for the drawing. It can't occur in path data or in a name. */
const ID_PLACE = "§";

const kept = keptDrawings();

/**
 * Finished drawings, in memory for as long as the server runs. The server loads this module more than once (for pages,
 * for client components, for its own start), and all of these share one store. While the site is being developed, each
 * change of a scene has to show, so there it goes with the module.
 */
function keptDrawings(): Map<DrawingName, Drawing> {
  if (process.env.NODE_ENV !== "production") return new Map();
  const shared = globalThis as typeof globalThis & { jassPlates?: Map<DrawingName, Drawing> };
  return (shared.jassPlates ??= new Map());
}

function drawingOf(name: DrawingName): Drawing {
  const known = kept.get(name);
  if (known) return known;
  const { build, look } = SCENES[name];
  const { model, points } = build();
  const drawing = draw(model, points, { ...PLATE_LOOK, ...look }, ID_PLACE);
  kept.set(name, drawing);
  return drawing;
}

/**
 * Draws a scene, or takes the finished drawing from memory. The ids inside begin with `id`, which has to differ for
 * every copy on a page: a browser does not print hatching whose pattern belongs to a copy that is hidden.
 */
export function drawPlate(name: DrawingName, { id = name }: { id?: string } = {}): Drawing {
  const drawing = drawingOf(name);
  return { ...drawing, body: drawing.body.replaceAll(ID_PLACE, id) };
}

/** The words that belong to a drawing. Not every drawing has some. */
export function fieldMarksOf(name: DrawingName): readonly FieldMark[] {
  return SCENES[name].marks ?? [];
}
