import type { MenuEntry } from "@/components/site-header";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { ThemeChoice } from "@/components/theme/theme-choice";
import { CopyButton } from "@/components/ui/copy-button";

type SiteFooterProps = {
  name: string;
  entries: MenuEntry[];
  /** The address of the Minecraft server. */
  address: string;
  themes: { key: string; name: string }[];
};

/** The rock below every page: the way on, the address to play at, and the colors. */
export function SiteFooter({ name, entries, address, themes }: SiteFooterProps) {
  return (
    <footer className="foot">
      <div className="wrap foot__grid">
        <nav aria-label="Footer">
          <ul className="foot__links">
            {entries.map(({ id, label, href }) => href && <li key={id}><PanelAwareLink href={href}>{label}</PanelAwareLink></li>)}
          </ul>
        </nav>
        <div className="foot__address">
          <p>
            <span className="foot__label">Minecraft server address</span>
            <span className="foot__host" data-copied-text>
              {address}
            </span>
          </p>
          <CopyButton text={address} />
        </div>
        <ThemeChoice themes={themes}>Theme</ThemeChoice>
        <small>
          © {new Date().getFullYear()} {name}. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
        </small>
      </div>
    </footer>
  );
}
