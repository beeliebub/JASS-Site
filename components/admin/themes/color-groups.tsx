import { ColorField } from "@/components/admin/themes/color-field";
import { COLOR_GROUPS, measure, type Measured } from "@/components/admin/themes/colors";
import { THEME_COLOR_NAMES } from "@/lib/theme-color-names";
import type { CustomThemeTokenField, ThemeColors } from "@/lib/themes";

type ColorGroupsProps = {
  /** What stands in the text fields. */
  typed: ThemeColors;
  colors: ThemeColors;
  onChange: (field: CustomThemeTokenField, typed: string) => void;
  tried: boolean;
};

/** The id of the part of the editor where this color is set. */
export const colorPlace = (field: CustomThemeTokenField) => `theme-${field}`;

/** The sixteen colors, and below each group how well they can be told apart. */
export function ColorGroups({ typed, colors, onChange, tried }: ColorGroupsProps) {
  return (
    <div className="flex flex-col gap-8">
      {COLOR_GROUPS.map((group) => (
        <div key={group.title} role="group" aria-label={group.title} className="border-t border-joint pt-5 first:border-0 first:pt-0">
          <h3 className="item__title font-sans">{group.title}</h3>
          <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {(Object.entries(group.colors) as [CustomThemeTokenField, string][]).map(([field, hint]) => (
              <div key={field} id={colorPlace(field)}>
                <ColorField label={THEME_COLOR_NAMES[field]} hint={hint} typed={typed[field]} color={colors[field]} onChange={(next) => onChange(field, next)} tried={tried} />
              </div>
            ))}
          </div>
          {group.pairs.length > 0 && <Verdicts all={group.pairs.map((pair) => measure(pair, colors))} />}
        </div>
      ))}
    </div>
  );
}

/** Only what is hard to read needs words. The others are there to be looked at, side by side. */
function Verdicts({ all }: { all: Measured[] }) {
  const good = all.filter((pair) => pair.good);
  return (
    <ul className="mt-5 flex flex-col gap-2 text-sm">
      {good.length > 0 && (
        <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span aria-hidden className="flex flex-wrap gap-1">
            {good.map((pair) => (
              <Sample key={pair.name} {...pair} />
            ))}
          </span>
          <span>{good.length < all.length ? "The others are fine." : all.every(({ mark }) => mark) ? "Easy to see." : "Easy to read."}</span>
        </li>
      )}
      {all
        .filter((pair) => !pair.good)
        .map((pair) => (
          <li key={pair.name} className="flex items-center gap-3">
            <Sample {...pair} />
            <span>
              {pair.name}: <strong className="text-danger">{pair.verdict}</strong>
            </span>
          </li>
        ))}
    </ul>
  );
}

function Sample({ name, front, back, mark }: Measured) {
  return (
    <span aria-hidden title={name} className={`grid h-7 w-10 shrink-0 forced-color-adjust-none place-items-center border border-border-strong font-semibold ${mark ? "" : "before:content-['Aa']"}`} style={{ background: back, color: front }}>
      {mark && <span className="blaze" />}
    </span>
  );
}
