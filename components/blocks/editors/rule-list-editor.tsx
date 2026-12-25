"use client";

import { useState } from "react";
import type { Rule } from "@/app/generated/prisma/client";
import { EditableText } from "@/components/admin/editable-text";
import { AddButton } from "@/components/admin/list-controls";
import { ChoiceSetting, SettingsBar } from "@/components/admin/settings";
import { ignoreFailure, useChanges, useSend } from "@/components/admin/use-changes";
import { ItemSettings } from "@/components/blocks/editors/item-settings";
import { Section } from "@/components/blocks/section";
import type { BlockEditorProps, SectionWithRules } from "@/components/blocks/types";
import { RuleItem, RuleSectionFrame, type RuleLayout } from "@/components/rules/rule-section";
import { TextAreaField, TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { callApi, saveFields } from "@/lib/api-client";
import { moveInList } from "@/lib/move-in-list";
import { withFirstNumbers } from "@/lib/rule-numbers";

type Texts = { title?: string; description?: string };

const LAYOUTS: Record<RuleLayout, string> = { rules: "Numbered rules", steps: "Steps to follow" };
const ITEM: Record<RuleLayout, string> = { rules: "rule", steps: "step" };
const doneBy = (method: "PUT" | "DELETE") => (method === "DELETE" ? "Deleted" : undefined);

export function RuleListEditor({ id: blockId, data: { layout = "rules" }, references, onSaveData }: BlockEditorProps<"ruleList">) {
  const send = useSend();
  const [sections, change] = useChanges(references.sections[blockId] ?? []);
  /** What the open window adds: a section, or a rule to this section. */
  const [adding, setAdding] = useState<"section" | SectionWithRules | null>(null);
  const item = ITEM[layout];

  const changeSections = (edit: (list: SectionWithRules[]) => SectionWithRules[], id: string, method: "PUT" | "DELETE", body?: object) =>
    change(edit, () => callApi(`/api/rule-sections/${id}`, { method, body }), doneBy(method));

  const inSection = (sectionId: string, edit: (rules: Rule[]) => Rule[]) => (list: SectionWithRules[]) =>
    list.map((section) => (section.id === sectionId ? { ...section, rules: edit(section.rules) } : section));

  const changeRules = (sectionId: string, edit: (rules: Rule[]) => Rule[], id: string, method: "PUT" | "DELETE", body?: object) =>
    change(inSection(sectionId, edit), () => callApi(`/api/rules/${id}`, { method, body }), doneBy(method));

  const editSection = (section: SectionWithRules, texts: Texts) => change(edited(section.id, texts), () => saveFields(`/api/rule-sections/${section.id}`, texts, section));
  const editRule = (rule: Rule, texts: Texts) => change(inSection(rule.sectionId, edited(rule.id, texts)), () => saveFields(`/api/rules/${rule.id}`, texts, rule));

  const edited = <Row extends { id: string }>(id: string, texts: Texts) => (rows: Row[]) => rows.map((row) => (row.id === id ? { ...row, ...texts } : row));
  const without = <Row extends { id: string }>(id: string) => (rows: Row[]) => rows.filter((row) => row.id !== id);

  return (
    <>
      <SettingsBar>
        <ChoiceSetting label="Shown as" value={layout} choices={LAYOUTS} onSave={(next) => onSaveData((current) => ({ ...current, layout: next }))} />
      </SettingsBar>
      {withFirstNumbers(sections).map(({ section, first }, place) => (
        <RuleSectionFrame
          key={section.id}
          id={section.id}
          layout={layout}
          titles={section.rules.map(({ title }) => title)}
          title={<EditableText wraps value={section.title} onSave={(title) => editSection(section, { title })} label={`title of section ${place + 1}`} />}
          description={<EditableText multiline allowEmpty placeholder="Introduction (optional)" value={section.description} onSave={(description) => editSection(section, { description })} label={`introduction of “${section.title}”`} />}
          controls={
            <ItemSettings
              what="section"
              name={section.title}
              loss={section.rules.length > 0 ? `Everything in it goes with it (${section.rules.length} ${item}${section.rules.length > 1 ? "s" : ""}). ` : ""}
              index={place}
              count={sections.length}
              onMove={(move) => ignoreFailure(changeSections((list) => moveInList(list, section.id, move), section.id, "PUT", { move }))}
              onDelete={() => ignoreFailure(changeSections(without(section.id), section.id, "DELETE"))}
            />
          }
          footer={
            <AddButton onClick={() => setAdding(section)} className="mt-8">
              Add {item}
            </AddButton>
          }
        >
          {section.rules.map((rule, index) => {
            const number = layout === "rules" ? first + index : index + 1;
            return (
              <RuleItem
                key={rule.id}
                layout={layout}
                number={number}
                heading="h3"
                title={<EditableText wraps value={rule.title} onSave={(title) => editRule(rule, { title })} label={`title of ${item} ${number}`} />}
                description={<EditableText multiline value={rule.description} onSave={(description) => editRule(rule, { description })} label={`text of ${item} ${number}`} />}
                controls={
                  <ItemSettings
                    what={item}
                    name={rule.title}
                    index={index}
                    count={section.rules.length}
                    onMove={(move) => ignoreFailure(changeRules(section.id, (rules) => moveInList(rules, rule.id, move), rule.id, "PUT", { move }))}
                    onDelete={() => ignoreFailure(changeRules(section.id, without(rule.id), rule.id, "DELETE"))}
                  />
                }
              />
            );
          })}
        </RuleSectionFrame>
      ))}
      <Section plain>
        <AddButton onClick={() => setAdding("section")}>
          Add section
        </AddButton>
      </Section>

      {adding && (
        <FormDialog
          title={adding === "section" ? "New section" : `New ${item} in “${adding.title}”`}
          action={adding === "section" ? "Add section" : `Add ${item}`}
          onClose={() => setAdding(null)}
          onSave={(fields) => {
            const texts = { title: fields.get("title"), description: fields.get("description") };
            return send(adding === "section" ? callApi("/api/rule-sections", { method: "POST", body: { blockId, ...texts } }) : callApi("/api/rules", { method: "POST", body: { sectionId: adding.id, ...texts } }));
          }}
        >
          <TextField label="Title" name="title" required autoFocus />
          <TextAreaField label={adding === "section" ? "Introduction" : "Text"} name="description" rows={3} required={adding !== "section"} hint={adding === "section" ? "Optional." : undefined} />
        </FormDialog>
      )}
    </>
  );
}
