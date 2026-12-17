export type SectionOption = { id: string; name: string };
export type ClassOption = { id: string; name: string; sections?: SectionOption[] };

export function sectionsForClass(classes: ClassOption[], classId: string, fallback: SectionOption[] = []) {
  if (!classId) return [];
  const linked = classes.find((row) => row.id === classId)?.sections ?? [];
  const source = fallback.length ? [...fallback, ...linked] : linked;
  const seen = new Set<string>();
  const list: SectionOption[] = [];
  for (const row of source) {
    const id = row.id;
    const name = row.name.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    list.push({ id, name });
  }
  return list;
}
