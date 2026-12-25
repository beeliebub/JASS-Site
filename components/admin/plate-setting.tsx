"use client";

import { useDeferredValue, useState } from "react";
import { ignoreFailure } from "@/components/admin/use-changes";
import { Plate } from "@/components/plates/plate";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PLATE_INFO, PLATE_NAMES, type PlateName } from "@/lib/plates/names";

type PlateSettingProps = { label?: string } & (
  | { required: true; value: PlateName; onSave: (next: PlateName) => Promise<unknown> }
  | { required?: false; value: PlateName | undefined; onSave: (next: PlateName | undefined) => Promise<unknown> }
);

/** Which of the site's own drawings stands here. */
export function PlateSetting({ label = "Drawing", ...props }: PlateSettingProps) {
  const [choosing, setChoosing] = useState(false);

  function choose(next: PlateName | undefined) {
    setChoosing(false);
    if (next === props.value) return;
    if (!props.required) ignoreFailure(props.onSave(next));
    else if (next) ignoreFailure(props.onSave(next));
  }

  return (
    <>
      <Button size="sm" onClick={() => setChoosing(true)}>
        {label}: {props.value ? PLATE_INFO[props.value].label : "none"}
      </Button>
      {choosing && <PlateDialog chosen={props.value} optional={!props.required} onChoose={choose} onClose={() => setChoosing(false)} />}
    </>
  );
}

function PlateDialog({ chosen, optional, onChoose, onClose }: { chosen: PlateName | undefined; optional: boolean; onChoose: (next: PlateName | undefined) => void; onClose: () => void }) {
  // The window opens at once and the drawings follow: making all of them takes a moment.
  const drawn = useDeferredValue(true, false);
  return (
    <Dialog title="Choose a drawing" onClose={onClose} wide>
      <ul className="plate-choices">
        {PLATE_NAMES.map((name) => (
          <li key={name}>
            <button type="button" aria-pressed={name === chosen} onClick={() => onChoose(name)}>
              <span className="plate-choices__picture">{drawn && <Plate name={name} />}</span>
              <strong>{PLATE_INFO[name].label}</strong>
              <small>For {PLATE_INFO[name].suits}</small>
            </button>
          </li>
        ))}
      </ul>
      <div className="dialog__actions">
        {optional && chosen && <Button onClick={() => onChoose(undefined)}>No drawing</Button>}
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
