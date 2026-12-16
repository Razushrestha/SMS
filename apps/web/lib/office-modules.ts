export type OfficeModule = {
  slug: string;
  title: string;
  group: string;
  hint: string;
  columns: string[];
};

export const officeModules: OfficeModule[] = [];

export function officeModule(slug: string) {
  return officeModules.find((item) => item.slug === slug) ?? null;
}
