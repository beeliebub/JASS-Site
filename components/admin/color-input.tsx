"use client";

import { useEffect, useEffectEvent, useRef } from "react";

type ColorInputProps = {
  /** Says what gets the color, such as "Color of “Events”". */
  label: string;
  value: string;
  /** Every color on the way, to show it at once. */
  onPick: (color: string) => void;
  /** The color that was chosen in the end. */
  onDone: (color: string) => void;
  disabled?: boolean;
};

/**
 * A color field that is done once: when the picker closes or the field is left,
 * not with every shade the pointer passes. React's onChange is the browser's
 * `input` event; the real `change` event has to be listened to directly.
 */
export function ColorInput({ label, value, onPick, onDone, disabled }: ColorInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const picked = useRef(false);
  const finish = useEffectEvent(() => {
    if (!picked.current || !input.current) return;
    picked.current = false;
    onDone(input.current.value);
  });

  useEffect(() => {
    const element = input.current;
    const events = ["change", "blur"];
    const listener = () => finish();
    events.forEach((event) => element?.addEventListener(event, listener));
    return () => events.forEach((event) => element?.removeEventListener(event, listener));
  }, []);

  return (
    <input
      ref={input}
      type="color"
      aria-label={label}
      title={label}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        picked.current = true;
        onPick(event.target.value);
      }}
      className="h-9 w-14 cursor-pointer border border-border-strong bg-background p-1 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
    />
  );
}
