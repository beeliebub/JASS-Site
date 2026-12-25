import { themeStyle } from "@/components/admin/themes/colors";
import { siteConfig } from "@/lib/site-config";
import type { ThemeColors } from "@/lib/themes";

/** Pieces of the real site in the colors of a theme. Only to look at, so nothing in it can be pressed or reached with the keyboard. */
export function ThemePreview({ colors }: { colors: ThemeColors }) {
  return (
    <div data-theme="own" style={themeStyle(colors)} inert className="forced-color-adjust-none border-2 border-line bg-background text-foreground">
      <div className="bar__logo border-b-2 border-line px-5 py-3">
        <span className="board">{siteConfig.name}</span>
      </div>
      <div className="cover tone-primary flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
        <div>
          <p className="font-display text-2xl font-extrabold">The top of a page</p>
          <p>The main color is behind it.</p>
        </div>
        <span className="go tone-primary">
          <span className="board">A sign</span>
        </span>
      </div>
      <div className="flex flex-col gap-4 p-5">
        <p>
          This is what a text looks like, with <span className="link">a link</span> in it. <span className="text-muted">Details are in quiet text.</span>
        </p>
        <div className="flex flex-wrap gap-3">
          <span className="btn">Save</span>
          <span className="btn btn--quiet">Cancel</span>
          <span className="btn btn--danger">Delete</span>
        </div>
        <div className="field">
          <span className="field__label">A field</span>
          <span className="control">Something typed</span>
          <span className="field__error">An error message</span>
        </div>
        <div className="notice tone-info">
          <p>
            <strong>A notice.</strong> It stands in a box. <span className="text-muted">With quiet text in it.</span>
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-8 gap-y-2 border-t border-joint pt-3">
          <li className="status">
            <span className="blaze blaze--online" />
            <span>
              <strong>Online</strong>, 12 players
            </span>
          </li>
          <li className="status">
            <span className="blaze blaze--offline" />
            <strong>Offline</strong>
          </li>
        </ul>
      </div>
    </div>
  );
}
