"use client";

import { newField, type DraftField } from "@/components/admin/own-blocks/draft";
import { FieldForm } from "@/components/admin/own-blocks/field-form";
import { canStayEmpty, KINDS } from "@/components/admin/own-blocks/kinds";
import { calledField, PLACES, type Problem } from "@/components/admin/own-blocks/problems";
import { AddButton, RowControls } from "@/components/admin/list-controls";
import { Item, ItemList } from "@/components/admin/page-parts";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { countOf } from "@/lib/format";
import { swapItems } from "@/lib/move-in-list";

const MOST_FIELDS = 50;
const MOST_ROW_FIELDS = 20;

/** What every field of the block has to know about the rest of it. */
export type BlockFacts = {
  /** The block has HTML of its own, so placeholders matter. */
  ownHtml: boolean;
  /** The placeholders that stand in this HTML. */
  used: ReadonlySet<string>;
  /** How many pages show the block. */
  pageCount: number;
  /** What to put right. Empty until somebody has tried to save. */
  problems: Problem[];
};

type FieldListProps = {
  fields: DraftField[];
  onChange: (fields: DraftField[]) => void;
  /** The field whose rows these fields make up. */
  outer?: DraftField;
  /** The field that is open, and behind it the one that is open among the fields of its rows. */
  opened: string[];
  onOpen: (opened: string[]) => void;
  facts: BlockFacts;
};

/** The fields of a block, or of the rows in one of its fields: one line each, and one of them open to change it. */
export function FieldList({ fields, onChange, outer, opened: [openId, ...openInside], onOpen, facts }: FieldListProps) {
  const confirm = useConfirm();
  const focusAfter = useFocusAfter(fields);
  const addButton = PLACES.addField(outer?.id);
  const editButton = (field: DraftField) => `${field.id}-edit`;

  function add() {
    const field = newField(fields);
    onChange([...fields, field]);
    onOpen([field.id]);
  }

  async function remove(field: DraftField, index: number) {
    const untouched = !field.stored && !field.label.trim() && field.choices.length === 0 && field.rowFields.length === 0;
    const text =
      field.stored && facts.pageCount > 0
        ? `As soon as you save, what stands in it disappears from ${countOf(facts.pageCount, "page")}.`
        : "It is only gone for good once you save the block.";
    if (!untouched && !(await confirm({ title: `Delete the field “${calledField(field)}”?`, text, action: "Delete field", danger: true }))) return;
    const neighbor = fields[index + 1] ?? fields[index - 1];
    focusAfter(neighbor ? editButton(neighbor) : addButton);
    onChange(fields.filter((other) => other !== field));
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {fields.length > 0 && (
        <div className="w-full">
          <ItemList label={outer ? `Fields in every row of “${calledField(outer)}”` : "Fields"}>
            {fields.map((field, index) => {
              const name = calledField(field);
              const open = field.id === openId;
              const wrong = !open && facts.problems.some((problem) => problem.open.includes(field.id));
              return (
                <Item
                  key={field.id}
                  title={name}
                  details={
                    <>
                      <span>{KINDS[field.kind].name}</span>
                      {field.required && canStayEmpty(field.kind) && <span>Can’t be left empty</span>}
                      {facts.ownHtml && field.label.trim() && <code className="font-mono">{`{{${field.key}}}`}</code>}
                      {wrong && <strong className="text-danger">Something is missing</strong>}
                    </>
                  }
                  actions={
                    <>
                      <Button id={editButton(field)} size="sm" className="min-w-16" onClick={() => onOpen(open ? [] : [field.id])} aria-label={open ? `Done with “${name}”` : `Edit “${name}”`}>
                        {open ? "Done" : "Edit"}
                      </Button>
                      <RowControls
                        name={name}
                        index={index}
                        count={fields.length}
                        onMove={(direction) => onChange(swapItems(fields, index, index + (direction === "up" ? -1 : 1)))}
                        onDelete={() => void remove(field, index)}
                      />
                    </>
                  }
                >
                  {open && (
                    <FieldForm
                      field={field}
                      siblings={fields.filter((other) => other !== field)}
                      inRow={outer !== undefined}
                      onChange={(next) => onChange(fields.map((other) => (other === field ? next : other)))}
                      facts={facts}
                    >
                      <FieldList
                        fields={field.rowFields}
                        onChange={(rowFields) => onChange(fields.map((other) => (other === field ? { ...field, rowFields } : other)))}
                        outer={field}
                        opened={openInside}
                        onOpen={(inside) => onOpen([field.id, ...inside])}
                        facts={facts}
                      />
                    </FieldForm>
                  )}
                </Item>
              );
            })}
          </ItemList>
        </div>
      )}
      {fields.length < (outer ? MOST_ROW_FIELDS : MOST_FIELDS) ? (
        <AddButton id={addButton} size={outer ? "sm" : "md"} onClick={add}>
          {outer ? "Add a field to the rows" : "Add a field"}
        </AddButton>
      ) : (
        <p className="field__note">No more fields fit in here.</p>
      )}
    </div>
  );
}
