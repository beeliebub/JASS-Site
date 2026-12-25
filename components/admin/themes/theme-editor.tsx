"use client";

import Link from "next/link";
import { useState } from "react";
import { LockedNotice } from "@/components/admin/locked-notice";
import { PageLinks } from "@/components/admin/page-links";
import { AdminPage, AdminSection } from "@/components/admin/page-parts";
import { SaveEditor, useSaveEditor } from "@/components/admin/save-editor";
import { NO_COLOR } from "@/components/admin/themes/color-field";
import { ColorGroups, colorPlace } from "@/components/admin/themes/color-groups";
import { builtInColors, hardToRead } from "@/components/admin/themes/colors";
import { ThemePreview } from "@/components/admin/themes/theme-preview";
import { ThemeSwatch } from "@/components/admin/themes/theme-swatch";
import { useConfirm } from "@/components/ui/dialog";
import { CheckField, TextField } from "@/components/ui/field";
import { callApi, saveFields } from "@/lib/api-client";
import { parseHex, rgbToHex } from "@/lib/color";
import type { OwnTheme } from "@/lib/own-themes";
import { THEME_COLOR_NAMES } from "@/lib/theme-color-names";
import { CUSTOM_THEME_TOKEN_FIELDS, THEME_IDS, THEMES, type CustomThemeTokenField, type ThemeColors } from "@/lib/themes";

const LIST = "/admin/themes";
const NAME_FIELD = "theme-name";
const NAME_MAX = 80;

/** What stands in the text fields, and the last colors in them that were colors. */
type Palette = { typed: ThemeColors; colors: ThemeColors };

const paletteOf = (theme: ThemeColors): Palette => {
  const colors = Object.fromEntries(CUSTOM_THEME_TOKEN_FIELDS.map((field) => [field, theme[field].toLowerCase()])) as ThemeColors;
  return { typed: colors, colors };
};

const listed = (names: string[]) => (names.length > 3 ? `${names.slice(0, 2).join(", ")}, and ${names.length - 2} more` : names.join(", "));

const focusIn = (place: string) => document.getElementById(place)?.querySelector<HTMLElement>("input:not([type=color])")?.focus();

type ThemeEditorProps = {
  /** Left out for a new one. */
  theme?: OwnTheme;
  /** What a new one can start from besides the built-in ones. */
  ownThemes?: OwnTheme[];
  /** The one it starts from, if somebody pressed "Copy". */
  copyOf?: OwnTheme;
};

/** Where a theme is made. Nothing is stored before "Save". */
export function ThemeEditor({ theme, ownThemes = [], copyOf }: ThemeEditorProps) {
  const confirm = useConfirm();
  const [begin] = useState(() => ({ name: theme?.name ?? (copyOf ? `${copyOf.name} (copy)`.slice(0, NAME_MAX) : ""), pickable: theme?.showInPicker ?? false }));
  const [name, setName] = useState(begin.name);
  const [pickable, setPickable] = useState(begin.pickable);
  const [palette, setPalette] = useState<Palette | null>(() => (theme ?? copyOf ? paletteOf((theme ?? copyOf)!) : null));
  /** The colors before anybody changed one, and the theme they came from. */
  const [start, setStart] = useState({ from: copyOf?.id, typed: palette?.typed });
  const [tried, setTried] = useState(false);

  const recolored = JSON.stringify(palette?.typed) !== JSON.stringify(start.typed);
  const unsaved = recolored || name !== begin.name || pickable !== begin.pickable;
  const { save, saving, failure } = useSaveEditor({ list: LIST, unsaved });

  const problems = [
    ...(name.trim() ? [] : [{ text: "The theme has no name yet.", goThere: () => focusIn(NAME_FIELD) }]),
    ...CUSTOM_THEME_TOKEN_FIELDS.filter((field) => palette && !parseHex(palette.typed[field])).map((field) => ({ text: `“${THEME_COLOR_NAMES[field]}” is no color yet. ${NO_COLOR}`, goThere: () => focusIn(colorPlace(field)) })),
  ];

  async function startFrom(id: string, called: string, colors: () => ThemeColors) {
    if (recolored && !(await confirm({ title: `Start again from “${called}”?`, text: "The colors you have changed are replaced.", action: "Replace colors", danger: true }))) return;
    const next = paletteOf(colors());
    setPalette(next);
    setStart({ from: id, typed: next.typed });
  }

  const recolor = (field: CustomThemeTokenField, typed: string) =>
    setPalette((current) => {
      if (!current) return current;
      const rgb = parseHex(typed);
      return { typed: { ...current.typed, [field]: typed }, colors: rgb ? { ...current.colors, [field]: rgbToHex(rgb) } : current.colors };
    });

  function trySave() {
    if (problems.length > 0 || !palette) return setTried(true);
    const body = { name: name.trim(), showInPicker: pickable, ...palette.colors };
    void save(body.name, async () => {
      if (!theme) return callApi<{ id: string }>("/api/custom-themes", { method: "POST", body });
      if (unsaved) await saveFields(`/api/custom-themes/${theme.id}`, body, theme);
      return theme;
    });
  }

  const pages = theme?.pages ?? [];
  const hard = palette ? hardToRead(palette.colors) : [];

  return (
    <AdminPage
      title={theme ? `Edit “${theme.name}”` : "New theme"}
      intro={
        <Link href={LIST} className="link">
          All themes
        </Link>
      }
    >
      <LockedNotice />
      <div className="contents" inert={saving}>
        {!theme && (
          <AdminSection title="Start" text="Take the colors of a theme that comes close, and change what you don’t like.">
            <div role="group" aria-label="Start from" className="grid gap-3 sm:grid-cols-2">
              {THEME_IDS.map((id) => (
                <StartButton key={id} name={THEMES[id].label} theme={id} chosen={start.from === id} onClick={() => void startFrom(id, THEMES[id].label, () => builtInColors(id))} />
              ))}
              {ownThemes.map((own) => (
                <StartButton key={own.id} name={own.name} theme={own} chosen={start.from === own.id} onClick={() => void startFrom(own.id, own.name, () => own)} />
              ))}
            </div>
          </AdminSection>
        )}
        {palette && (
          <>
            <AdminSection title="The theme">
              <div className="grid max-w-xl gap-5">
                <div id={NAME_FIELD}>
                  <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} maxLength={NAME_MAX} autoComplete="off" error={tried && !name.trim() ? "The theme needs a name." : undefined} hint="What admins and visitors read where they choose a theme." />
                </div>
                <CheckField label="Visitors can choose it" hint="It then stands beside the other themes at the end of every page." checked={pickable} onChange={(event) => setPickable(event.target.checked)} />
              </div>
            </AdminSection>
            <AdminSection wide title="Colors" text="Press a color to pick another one, or type it. Below every group you see whether its texts can still be read.">
              <div className="grid items-start gap-x-(--col) gap-y-8 lg:grid-cols-2">
                <ColorGroups typed={palette.typed} colors={palette.colors} onChange={recolor} tried={tried} />
                <div className="flex flex-col gap-3 max-lg:order-first lg:sticky lg:top-20">
                  <ThemePreview colors={palette.colors} />
                  <p aria-live="polite" className="text-sm">
                    {hard.length === 0 ? (
                      "Everything is easy to read."
                    ) : (
                      <>
                        <strong>{hard.length === 1 ? "One thing is hard to read:" : `${hard.length} things are hard to read:`}</strong> {listed(hard.map((pair) => pair.name))}. You can save the theme all the same.
                      </>
                    )}
                  </p>
                </div>
              </div>
            </AdminSection>
          </>
        )}
      </div>

      {palette && (
        <SaveEditor list={LIST} entry={theme} saving={saving} failure={failure} onSave={trySave} problems={tried ? problems : []}>
          {pages.length > 0 ? (
            <p>
              Saving changes {pages.length === 1 ? "this page" : "these pages"} at once: <PageLinks pages={pages} />.{begin.pickable && " Visitors who chose this theme see the new colors everywhere."}
            </p>
          ) : begin.pickable ? (
            <p>Visitors who chose this theme see the new colors at once.</p>
          ) : (
            <p>
              No page has this theme yet. You can give it to one under{" "}
              <Link href="/admin/pages" className="link">
                Admin &gt; Pages
              </Link>
              .
            </p>
          )}
        </SaveEditor>
      )}
    </AdminPage>
  );
}

function StartButton({ name, theme, chosen, onClick }: { name: string; theme: Parameters<typeof ThemeSwatch>[0]["theme"]; chosen: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={chosen} onClick={onClick} className={`flex min-w-0 cursor-pointer items-center gap-4 p-3 text-left font-semibold wrap-anywhere ${chosen ? "border-2 border-line" : "border border-border-strong hover:border-line"}`}>
      <ThemeSwatch theme={theme} />
      <span className="min-w-0">
        {name}
        {chosen && <span className="block text-sm font-normal text-muted">You started from this one.</span>}
      </span>
    </button>
  );
}
