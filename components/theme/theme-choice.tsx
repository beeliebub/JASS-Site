"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { THEME_SCRIPT_ID } from "@/components/theme/theme-script";
import { parseHex, rgbToHex } from "@/lib/color";
import { THEME_CHOSEN } from "@/lib/theme-script";
import { OWN_DAY_THEME, OWN_NIGHT_THEME, STORAGE_KEY_COLOR, STORAGE_KEY_THEME } from "@/lib/themes";

/** `color` is what the color picker opens with, `picked` whether the visitor has ever chosen one. */
type Choice = { theme: string; day: boolean; color: string; picked: boolean };

function stored(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/** Stores a choice, or forgets it. lib/theme-script.ts does the rest, in this window and in every other one. */
function choose(theme: string | null, color?: string) {
  try {
    if (color) localStorage.setItem(STORAGE_KEY_COLOR, color);
    if (theme === null) localStorage.removeItem(STORAGE_KEY_THEME);
    else localStorage.setItem(STORAGE_KEY_THEME, theme);
  } catch {
    // A browser that stores nothing keeps the theme until the page is loaded again.
    if (theme) document.documentElement.dataset.theme = theme;
  }
  dispatchEvent(new Event(THEME_CHOSEN));
}

function onChange(notify: () => void) {
  const events = [THEME_CHOSEN, "storage"];
  const night = matchMedia("(prefers-color-scheme: dark)");
  events.forEach((name) => addEventListener(name, notify));
  night.addEventListener("change", notify);
  return () => {
    events.forEach((name) => removeEventListener(name, notify));
    night.removeEventListener("change", notify);
  };
}

/** What is shown right now, as text: React compares it to see whether anything has changed. */
function current(): string {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const picked = parseHex(stored(STORAGE_KEY_COLOR));
  const color = picked ?? parseHex(styles.getPropertyValue("--primary"));
  return JSON.stringify({
    theme: root.dataset.theme ?? "",
    day: styles.getPropertyValue("--day").trim() === "100%",
    color: color ? rgbToHex(color) : "#000000",
    picked: picked !== null,
  } satisfies Choice);
}

/** A block in the colors of a theme, or in three that stand for all of them. */
function Cube({ theme }: { theme?: string }) {
  return (
    <svg viewBox="0 0 34 38" aria-hidden className={`cube ${theme ? "" : "cube--any"}`} data-theme={theme}>
      <path className="cube__top" d="M17 1l16 9-16 9-16-9z" />
      <path className="cube__left" d="M1 10l16 9v18L1 28z" />
      <path className="cube__right" d="M33 10l-16 9v18l16-9z" />
      <path className="cube__edges" d="M17 1l16 9v18l-16 9-16-9V10zM1 10l16 9 16-9M17 19v18" />
    </svg>
  );
}

/** The themes to choose from, one made from a color of the visitor's own, and the way back to what the device asks for. */
export function ThemeChoice({ themes, children }: { themes: { key: string; name: string }[]; children: ReactNode }) {
  const known = useSyncExternalStore(onChange, current, () => "");
  const choice: Choice = known ? JSON.parse(known) : { theme: "", day: true, color: "#000000", picked: false };
  const chosen = known !== "" && stored(STORAGE_KEY_THEME) !== "";
  const ownTheme = choice.day ? OWN_DAY_THEME : OWN_NIGHT_THEME;
  const own = choice.theme === ownTheme;

  // A page that the browser puts together itself, such as "not found", never ran the script in its head: only a script added like this one runs.
  useLayoutEffect(() => {
    if (document.documentElement.dataset.theme) return;
    const script = document.createElement("script");
    script.textContent = document.getElementById(THEME_SCRIPT_ID)?.textContent ?? "";
    document.head.append(script);
    dispatchEvent(new Event(THEME_CHOSEN));
  }, []);

  return (
    <fieldset className="editions">
      <legend>{children}</legend>
      {themes.map(({ key, name }) => (
        <button key={key} type="button" className="edition" aria-pressed={choice.theme === key} onClick={() => choose(key)}>
          <Cube theme={key} />
          {name}
        </button>
      ))}
      <label className="edition" data-chosen={own || undefined}>
        <Cube theme={choice.picked ? ownTheme : undefined} />
        Your color
        {/* A click already chooses it: whoever closes the picker again without another color would otherwise see nothing happen. */}
        <input type="color" value={choice.color} onClick={() => { if (!own) choose(ownTheme, choice.color); }} onChange={(event) => choose(ownTheme, event.target.value)} />
      </label>
      {chosen && (
        <button
          type="button"
          className="edition edition--reset"
          onClick={({ currentTarget }) => {
            choose(null);
            // This button goes away now. The focus goes on to the theme that is shown instead.
            const shown = currentTarget.parentElement?.querySelector(`[data-theme="${document.documentElement.dataset.theme}"]`);
            shown?.closest("button")?.focus();
          }}
        >
          Reset
        </button>
      )}
    </fieldset>
  );
}
