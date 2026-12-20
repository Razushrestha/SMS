export type SectionOption = { id: string; name: string };
export type ClassOption = { id: string; name: string; sections?: SectionOption[] };

function uniqueSections(rows: SectionOption[]) {
  const seen = new Set<string>();
  const list: SectionOption[] = [];
  for (const row of rows) {
    const id = row.id;
    const name = row.name?.trim() ?? "";
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    list.push({ id, name });
  }
  return list;
}

export function sectionsForClass(classes: ClassOption[], classId: string, fallback: SectionOption[] = []) {
  if (!classId) return [];
  const linked = uniqueSections(classes.find((row) => row.id === classId)?.sections ?? []);
  return linked.length ? linked : uniqueSections(fallback);
}

export function withCurrentSection(options: SectionOption[], id?: string | null, name?: string | null) {
  if (!id || options.some((row) => row.id === id)) return options;
  return uniqueSections([...options, { id, name: name?.trim() || "Section" }]);
}
