"use client";

import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { EditableText } from "@/components/admin/editable-text";
import { AddButton, DeleteButton, MoveDownButton, MoveUpButton } from "@/components/admin/list-controls";
import { listChanges } from "@/components/admin/list-changes";
import { ignoreFailure } from "@/components/admin/use-changes";
import { useItemKeys } from "@/components/admin/use-item-keys";
import { ItemSettings } from "@/components/blocks/editors/item-settings";
import { Section } from "@/components/blocks/section";
import type { BlockEditorProps } from "@/components/blocks/types";
import { TableFrame } from "@/components/blocks/views/table-view";
import { useConfirm } from "@/components/ui/dialog";

const MAX_COLUMNS = 12;
const MAX_ROWS = 50;

/** The headings count as a row of their own, above the first. */
const HEADINGS = -1;

/** Changes one place of a list, or puts something new behind it. */
const replaceAt = <Item,>(items: Item[], at: number, item: Item) => items.map((other, index) => (index === at ? item : other));
const insertBehind = <Item,>(items: Item[], at: number, item: Item) => [...items.slice(0, at + 1), item, ...items.slice(at + 1)];

/**
 * The table as visitors see it, with a field in every cell. Tab goes from cell
 * to cell like in a spreadsheet. On a phone each row becomes a card, so nobody
 * has to scroll sideways to write (app/styles/tables.css).
 */
export function TableEditor({ data: { caption = "", headers, rows }, onSaveData }: BlockEditorProps<"table">) {
  const confirm = useConfirm();
  const table = useRef<HTMLDivElement>(null);
  /** The place that takes the keyboard as soon as the table shows the change that was just made. */
  const goTo = useRef<string | null>(null);
  const rowKeys = useItemKeys(rows);
  const columnKeys = useItemKeys(headers);

  // A layout effect, because an ordinary one can still be waiting when somebody presses the next button. It would
  // look for the place in a table that doesn't show the change yet, and open the wrong cell.
  useLayoutEffect(() => {
    const place = goTo.current && table.current?.querySelector<HTMLElement>(goTo.current);
    if (!place) return;
    goTo.current = null;
    // An empty cell opens for writing, a button only gets the focus.
    if (place.matches(".editable")) place.click();
    else place.focus();
  }, [headers, rows]);

  // Every row has as many cells as there are columns. The site refuses anything else, so a column changes in all of them at once.
  const changeColumns = (edit: (cells: string[]) => string[], done?: string) => onSaveData((current) => ({ ...current, headers: edit(current.headers), rows: current.rows.map(edit) }), done);
  const changeRows = (edit: (list: string[][]) => string[][], done?: string) => onSaveData((current) => ({ ...current, rows: edit(current.rows) }), done);
  const columnList = listChanges(changeColumns);
  const rowList = listChanges(changeRows);

  const columnName = (column: number) => headers[column] || `column ${column + 1}`;
  const cellIn = (row: number, column: number) => `[data-cell="${row}.${column}"] .editable`;

  function addRow(behind: number) {
    goTo.current = cellIn(behind + 1, 0);
    ignoreFailure(changeRows((list) => insertBehind(list, behind, headers.map(() => ""))));
  }

  function addColumn() {
    goTo.current = cellIn(HEADINGS, headers.length);
    columnList.add("");
  }

  function moveColumn(column: number, direction: "up" | "down") {
    const next = column + (direction === "up" ? -1 : 1);
    goTo.current = `[data-column="${next}"] button:enabled`;
    columnList.move(column, direction);
  }

  async function deleteColumn(column: number) {
    if (!(await confirm({ title: `Delete the column “${columnName(column)}”?`, text: "Its cells go with it. You can bring it back under Admin > Changes.", action: "Delete", danger: true }))) return;
    goTo.current = `[data-column="${Math.min(column, headers.length - 2)}"] button:enabled`;
    columnList.remove(column);
  }

  /**
   * From an open cell on to the next one, past the buttons in between. Escape or Enter closes the cell, and Tab does
   * what it always does. So it does in a cell that could not be stored, whose message has buttons of its own.
   */
  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab" || !(event.target instanceof HTMLTextAreaElement) || event.target.matches("[aria-invalid]")) return;
    const cells = [...event.currentTarget.querySelectorAll("[data-cell]")];
    const at = cells.findIndex((cell) => cell.contains(event.target as Node));
    const next = at < 0 ? undefined : cells[at + (event.shiftKey ? -1 : 1)]?.querySelector<HTMLElement>("textarea, .editable");
    if (!next) return;
    event.preventDefault();
    if (next.matches(".editable")) next.click();
    else next.focus();
  }

  return (
    <Section flow>
      <div ref={table} onKeyDown={handleKeyDown} className="table-edit">
        <TableFrame label={caption}>
          <caption>
            <span>
              <EditableText wraps value={caption} onSave={(next) => onSaveData((current) => ({ ...current, caption: next }))} label="caption" allowEmpty placeholder="Caption (optional)" />
            </span>
          </caption>
          <thead>
            <tr>
              {headers.map((header, column) => (
                <th key={columnKeys[column]} scope="col">
                  <div data-cell={`${HEADINGS}.${column}`} data-heading={`Heading of column ${column + 1}`}>
                    <EditableText wraps value={header} onSave={(next) => onSaveData((current) => ({ ...current, headers: replaceAt(current.headers, column, next) }))} label={`heading of column ${column + 1}`} allowEmpty placeholder="Heading" />
                  </div>
                  <div data-column={column} className="table-edit__buttons">
                    <MoveUpButton label={`Move column “${columnName(column)}” to the left`} disabled={column === 0} onClick={() => moveColumn(column, "up")} className="md:-rotate-90" />
                    <MoveDownButton label={`Move column “${columnName(column)}” to the right`} disabled={column === headers.length - 1} onClick={() => moveColumn(column, "down")} className="md:-rotate-90" />
                    <DeleteButton label={`Delete column “${columnName(column)}”`} disabled={headers.length === 1} onClick={() => void deleteColumn(column)} />
                  </div>
                </th>
              ))}
              <td />
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, row) => {
              const name = cells[0] || `${row + 1}`;
              return (
                <tr key={rowKeys[row]}>
                  {cells.map((cell, column) => {
                    const Cell = column === 0 && cells.length > 1 ? "th" : "td";
                    return (
                      <Cell key={columnKeys[column]} scope={Cell === "th" ? "row" : undefined} data-cell={`${row}.${column}`} data-heading={columnName(column)}>
                        <EditableText
                          multiline
                          value={cell}
                          onSave={(next) => changeRows((list) => replaceAt(list, row, replaceAt(list[row], column, next)))}
                          label={`${columnName(column)} in row “${name}”`}
                          allowEmpty
                          placeholder="empty"
                        />
                      </Cell>
                    );
                  })}
                  <td>
                    <div className="table-edit__buttons">
                      <AddButton size="sm" aria-label={`Add a row below “${name}”`} title="Add a row below" disabled={rows.length >= MAX_ROWS} onClick={() => addRow(row)} className="btn--icon" />
                      <ItemSettings what="row" name={name} index={row} count={rows.length} onMove={(direction) => rowList.move(row, direction)} onDelete={() => rowList.remove(row)} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
        <div className="mt-5 flex flex-wrap gap-2">
          <AddButton disabled={rows.length >= MAX_ROWS} onClick={() => addRow(rows.length - 1)}>
            Add row
          </AddButton>
          <AddButton disabled={headers.length >= MAX_COLUMNS} onClick={addColumn}>
            Add column
          </AddButton>
        </div>
      </div>
    </Section>
  );
}
