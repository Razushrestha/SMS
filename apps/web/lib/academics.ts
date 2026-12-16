export type SectionOption = { id: string; name: string };
export type ClassOption = { id: string; name: string; sections?: SectionOption[] };

export function sectionsForClass(classes: ClassOption[], classId: string, fallback: SectionOption[] = []) {
  const selected = classes.find((row) => row.id === classId);
  return selected?.sections?.length ? selected.sections : fallback;
}
