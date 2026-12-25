import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";

/** Short cells, like "June 10", stay on one line: the longer ones have more room to give. So do commands, which are hard to read in pieces. */
export const cellClass = (text: string, isCode = false) => (text.length <= (isCode ? 28 : 14) ? "whole" : undefined);

/** The same for a cell with signs for links, bold type and code in it. */
const classOf = (cell: string) => cellClass(cell.replace(/\]\([^)]*\)|[*`[\]]/g, "").trim(), /^`[^`]+`$/.test(cell.trim()));

/** The frame of every table. One that is wider than its column scrolls in here; being focusable lets the arrow keys do that. */
export function TableFrame({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label || "Table"} tabIndex={0} className="table-frame">
      <table>{children}</table>
    </div>
  );
}

export function TableView({ data: { caption, headers, rows } }: BlockViewProps<"table">) {
  if (headers.length === 0) return null;
  return (
    <Section flow>
      <TableFrame label={caption}>
        {caption && (
          <caption>
            <span>
              <InlineText>{caption}</InlineText>
            </span>
          </caption>
        )}
        {headers.some(Boolean) && (
          <thead>
            <tr>
              {headers.map((header, column) =>
                header ? (
                  <th key={column} scope="col" className={classOf(header)}>
                    <InlineText>{header}</InlineText>
                  </th>
                ) : (
                  <td key={column} />
                ),
              )}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((cells, row) => (
            <tr key={row}>
              {cells.map((cell, column) =>
                // The first cell of a row names it, as in "TNT | only with permission".
                column === 0 && cell && cells.length > 1 ? (
                  <th key={column} scope="row" className={classOf(cell)}>
                    <InlineText>{cell}</InlineText>
                  </th>
                ) : (
                  <td key={column} className={classOf(cell)}>
                    <InlineText>{cell}</InlineText>
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </TableFrame>
    </Section>
  );
}
