import { useId } from "react";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { drawPlate, WORLD_PLACES, type PlateName } from "@/lib/plates";
import { PlateDrawing, placeStyle } from "./plate";

/** A number that is only shown, or one that leads to a page. */
export type WorldNumber = number | { number: number; href: string };

/**
 * The landscape on the front page, with numbers on the things that the key beside it explains. A name that has no place
 * in the drawing is ignored (`isWorldPlace` tells which have one).
 *
 * A number and its line in the key light up together if both are inside an element with the class `plate-and-key`, and
 * the line in the key has `data-plate-key` with the same name.
 */
export function WorldPlate({ numbers = {}, title, className = "" }: { numbers?: Partial<Record<PlateName, WorldNumber>>; title?: string; className?: string }) {
  const drawing = drawPlate("world", { id: `${useId()}world` });
  return (
    <span className={`plate-frame ${className}`}>
      <PlateDrawing drawing={drawing} title={title} />
      {WORLD_PLACES.map((name) => {
        const entry = numbers[name];
        if (entry === undefined) return null;
        const { number, href } = typeof entry === "number" ? { number: entry, href: undefined } : entry;
        // The key has the same links, in order and with their titles. These are only a shortcut for the mouse.
        const shared = { className: "plate-number", "data-plate": name, style: placeStyle(drawing.at[name]), "aria-hidden": true, children: <b className="number">{number}</b> };
        return href ? <PanelAwareLink key={name} href={href} tabIndex={-1} {...shared} /> : <span key={name} {...shared} />;
      })}
    </span>
  );
}
