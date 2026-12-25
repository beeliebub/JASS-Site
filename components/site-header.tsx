"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PanelAwareLink } from "@/components/panel-aware-link";

type Entry = { id: string; label: string; href: string | null };
export type MenuEntry = Entry & { children: Entry[] };

/** Whether the visitor is on this page, or on one below it. */
function standsAt(pathname: string, href: string | null): "page" | "true" | undefined {
  if (!href) return undefined;
  if (pathname === href) return "page";
  return href !== "/" && pathname.startsWith(`${href}/`) ? "true" : undefined;
}

/** The whole menu on small screens; otherwise the id of the entry whose menu is open. */
const EVERYTHING = "everything";

/**
 * The header. On wide screens an entry with a menu opens by pointing at it or
 * with the button beside it; its own link stays a link. On small screens one
 * button opens everything. Escape closes both, also a menu that only opened
 * because the mouse is there.
 */
export function SiteHeader({ name, entries, slot, tools }: { name: string; entries: MenuEntry[]; slot?: ReactNode; tools?: ReactNode }) {
  const pathname = usePathname();
  const bar = useRef<HTMLElement>(null);
  const sheetId = useId();
  const [open, setOpen] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDismissed(true);
      const button = bar.current?.querySelector<HTMLElement>('[aria-expanded="true"]');
      if (!button) return;
      setOpen(null);
      button.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  const toggle = (id: string) => setOpen((current) => (current === id ? null : id));
  const link = ({ id, label, href }: Entry) => (
    <PanelAwareLink key={id} href={href ?? "#"} aria-current={standsAt(pathname, href)}>
      {label}
    </PanelAwareLink>
  );

  return (
    <header
      ref={bar}
      className="bar"
      onClick={(event) => {
        if ((event.target as Element).closest("a")) setOpen(null);
      }}
      onBlur={({ currentTarget, relatedTarget }) => {
        // An open menu belongs to its entry, the one of small screens to the whole header.
        const opened = currentTarget.querySelector('[aria-expanded="true"]')?.closest("li, header");
        if (relatedTarget && !opened?.contains(relatedTarget)) setOpen(null);
      }}
    >
      <div className="wrap bar__row">
        <Link href="/" prefetch={false} className="bar__logo" aria-label={`${name}, front page`}>
          <span className="board">{name}</span>
        </Link>
        {slot && <div className="bar__slot">{slot}</div>}

        <nav className="nav" aria-label="Main" data-dismissed={dismissed || undefined} onPointerEnter={() => setDismissed(false)}>
          <ul>
            {entries.map((entry) => {
              if (entry.children.length === 0) return <li key={entry.id}>{link(entry)}</li>;
              const button = (
                <button type="button" className={entry.href ? "nav__more" : "nav__label"} aria-expanded={open === entry.id} aria-label={entry.href ? `More below ${entry.label}` : undefined} onClick={() => toggle(entry.id)}>
                  {!entry.href && entry.label}
                  <svg viewBox="0 0 14 8" aria-hidden>
                    <path d="M0 0h14v2h-2v2h-2v2H8v2H6V6H4V4H2V2H0z" fill="currentColor" />
                  </svg>
                </button>
              );
              return (
                <li key={entry.id}>
                  <span className="nav__row">
                    {entry.href && link(entry)}
                    {button}
                  </span>
                  <ul className="menu">
                    {entry.children.map((child) => (
                      <li key={child.id}>{link(child)}</li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </nav>
        {tools}

        <button type="button" className="bar__menu" aria-expanded={open === EVERYTHING} aria-controls={sheetId} onClick={() => toggle(EVERYTHING)}>
          <svg viewBox="0 0 22 16" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
            <path d={open === EVERYTHING ? "M4 1l14 14M18 1L4 15" : "M0 2h22M0 8h22M0 14h22"} />
          </svg>
          Menu
        </button>
      </div>

      <nav id={sheetId} className="sheet" aria-label="Main" hidden={open !== EVERYTHING}>
        <ul className="wrap">
          {entries.map((entry) => (
            <li key={entry.id}>
              {entry.href ? link(entry) : <span className="sheet__label">{entry.label}</span>}
              {entry.children.length > 0 && (
                <ul className="sheet__more">
                  {entry.children.map((child) => (
                    <li key={child.id}>{link(child)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
