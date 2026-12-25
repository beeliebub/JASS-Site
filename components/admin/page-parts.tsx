import type { ReactNode } from "react";

/** The frame of a page under /admin: what it is for, and the one thing people mostly come to do. */
export function AdminPage({ title, intro, action, children }: { title: string; intro?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="wrap admin">
      <header className="admin__head">
        <div>
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}

/** A part of such a page. The heading stands in the margin; `wide` puts it above, for lists that need the whole width. */
export function AdminSection({ title, text, wide = false, children }: { title: string; text?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <section className={wide ? "admin__section admin__section--wide" : "admin__section"}>
      <div className="admin__about">
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

type ItemListProps = {
  label: string;
  /** Two entries on a line, where none of them has buttons. */
  paired?: boolean;
  /** For entries with one or two small buttons: these stay beside the name on a phone. */
  compact?: boolean;
  children: ReactNode;
};

/** A list of things to manage, one line each. On a phone every line becomes a small stack. */
export function ItemList({ label, paired, compact, children }: ItemListProps) {
  return (
    <ul className={["items", paired && "items--paired", compact && "items--compact"].filter(Boolean).join(" ")} aria-label={label}>
      {children}
    </ul>
  );
}

/** For a link in such a list. On a touch screen it is as tall as a finger needs it, without pushing the lines apart. */
export const ITEM_LINK = "link pointer-coarse:-my-3 pointer-coarse:inline-block pointer-coarse:py-3";

/** One of them: what it is, what there is to know about it, and what can be done with it. */
export function Item({ title, details, actions, children }: { title: ReactNode; details?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <li className="item">
      <div className="item__about">
        <div className="item__title">{title}</div>
        {details && <div className="item__details">{details}</div>}
      </div>
      {actions && <div className="item__actions">{actions}</div>}
      {children && <div className="item__more">{children}</div>}
    </li>
  );
}

/** In place of a list with nothing in it: what will stand here, and how to begin. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="border-y border-joint py-6 text-muted">{children}</p>;
}

/** Something to know before going on. */
export function Notice({ tone = "neutral", children }: { tone?: "neutral" | "warning" | "danger"; children: ReactNode }) {
  return <div className={`notice tone-${tone}`}>{children}</div>;
}
