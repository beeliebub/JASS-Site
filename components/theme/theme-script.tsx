import { THEME_SCRIPT } from "@/lib/theme-script";

export const THEME_SCRIPT_ID = "theme";

/** React writes the text of a script exactly as it is, so it needs no escaping here. */
export function ThemeScript() {
  return <script id={THEME_SCRIPT_ID}>{THEME_SCRIPT}</script>;
}
