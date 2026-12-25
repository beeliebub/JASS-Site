import { themeStyle } from "@/components/admin/themes/colors";
import { CUSTOM_THEME_TOKEN_TO_CSS_VAR, type ThemeColors, type ThemeId } from "@/lib/themes";

const SHOWN = ["background", "surface2", "foreground", "primary", "accent"] as const;

/** A small picture of a theme: a built-in one by its id, one of the admins' own by its colors. */
export function ThemeSwatch({ theme }: { theme: ThemeId | ThemeColors }) {
  const own = typeof theme !== "string";
  return (
    <span aria-hidden data-theme={own ? "own" : theme} style={own ? themeStyle(theme) : undefined} className="inline-flex h-8 shrink-0 forced-color-adjust-none border-2 border-line">
      {SHOWN.map((field) => (
        <span key={field} className="w-5" style={{ background: `var(${CUSTOM_THEME_TOKEN_TO_CSS_VAR[field]})` }} />
      ))}
    </span>
  );
}
