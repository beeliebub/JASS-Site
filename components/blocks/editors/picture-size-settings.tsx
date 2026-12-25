"use client";

import { ChoiceSetting, NumberSetting } from "@/components/admin/settings";
import { DIMENSION_MAX, DIMENSION_MIN, SCALE_MAX, SCALE_MIN, type ImageSize } from "@/lib/image-size";

type Mode = "fit" | "scale" | "custom";
const MODES: Record<Mode, string> = { fit: "Automatic", scale: "Part of the width", custom: "In pixels" };

/** How big a picture is shown. */
export function PictureSizeSettings({ value: { sizeMode, scale, width, height }, onSave }: { value: ImageSize; onSave: (next: ImageSize) => Promise<unknown> }) {
  const mode: Mode = sizeMode ?? "fit";
  return (
    <>
      <ChoiceSetting label="Size" value={mode} choices={MODES} onSave={(next) => onSave({ sizeMode: next === "fit" ? null : next, ...(next === "scale" ? { scale: scale ?? SCALE_MAX } : {}) })} />
      {mode === "scale" && <NumberSetting label="Percent" value={scale} min={SCALE_MIN} max={SCALE_MAX} onSave={(next) => onSave({ scale: next })} />}
      {mode === "custom" && (
        <>
          <NumberSetting label="Width" value={width} min={DIMENSION_MIN} max={DIMENSION_MAX} empty="auto" onSave={(next) => onSave({ width: next })} />
          <NumberSetting label="Height" value={height} min={DIMENSION_MIN} max={DIMENSION_MAX} empty="auto" onSave={(next) => onSave({ height: next })} />
        </>
      )}
    </>
  );
}
