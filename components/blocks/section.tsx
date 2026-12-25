import type { ReactNode } from "react";

type SectionProps = {
  id?: string;
  /** What stands in the margin on the left: the heading (an h2), an introduction, a drawing. */
  margin?: ReactNode;
  /** The margin stays in view while the content beside it scrolls by. */
  follow?: boolean;
  /** The content takes the margin as well. */
  wide?: boolean;
  /** Without the line on top, for blocks that go on with what stands above them. */
  plain?: boolean;
  /** For a text and what goes with it, such as a table or a picture: several in a row read as one text. */
  flow?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * The frame of a block. Its text always starts in the same column, with or
 * without a heading beside it, so that everything on a page stands in line.
 */
export function Section({ id, margin, follow, wide, plain, flow, className = "", children }: SectionProps) {
  return (
    <section id={id} className={`section ${plain ? "section--plain" : ""} ${flow ? "section--flow" : ""} ${className}`}>
      <div className="wrap">
        {margin && <div className="section__margin">{follow ? <div className="section__follow">{margin}</div> : margin}</div>}
        <div className={wide ? "section__wide" : "section__content"}>{children}</div>
      </div>
    </section>
  );
}
