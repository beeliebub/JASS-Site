import type { Look } from "./draw";
import type { Model, Point } from "./voxel";

export type Scene<PointName extends string = string> = {
  build: () => { model: Model; points?: Record<PointName, Point> };
  look?: Partial<Look>;
};
