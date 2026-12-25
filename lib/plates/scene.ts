import type { Look } from "./draw";
import type { Model, Point } from "./voxel";

/** A few words on a shelf at the edge of a drawing, with a line to the thing they name. At most three for each scene. */
export type FieldMark<PointName extends string = string> = {
  at: PointName;
  side: "left" | "right";
  /** Where the shelf is, in percent of the height from the top. It has to be a place that is free in the drawing. */
  height: number;
  words: string;
};

export type Scene<PointName extends string = string> = {
  build: () => { model: Model; points: Record<PointName, Point> };
  marks?: readonly FieldMark<PointName>[];
  look?: Partial<Look>;
};

/** Written around every scene, so that a field mark that leads to an unknown point is a type error. */
export function scene<PointName extends string>(definition: Scene<PointName>): Scene {
  return definition;
}
