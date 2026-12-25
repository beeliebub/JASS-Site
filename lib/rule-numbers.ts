/** Rules are numbered through all sections, so "rule 12" means the same thing in chat and on the page. */
export function withFirstNumbers<Section extends { rules: readonly unknown[] }>(sections: readonly Section[]): { section: Section; first: number }[] {
  let next = 1;
  return sections.map((section) => {
    const first = next;
    next += section.rules.length;
    return { section, first };
  });
}
