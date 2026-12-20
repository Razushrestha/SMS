import { materialCsv } from "@/lib/study-materials";

export type LibrarySubjectRow = {
  id: string;
  name: string;
  code: string;
  kind?: string;
  optional?: boolean;
  libraryCategoryId: string | null;
  categoryName: string | null;
};

export type LibrarySubjectSort = "sl" | "name" | "category" | "code";
export const LIBRARY_SUBJECT_PAGE_SIZE = 10;

export function searchLibrarySubjects(rows: LibrarySubjectRow[], quick: string) {
  const needle = quick.trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) =>
    `${row.name} ${row.categoryName ?? ""} ${row.code}`.toLowerCase().includes(needle),
  );
}

export function sortLibrarySubjects(rows: LibrarySubjectRow[], sortKey: LibrarySubjectSort, sortDir: "asc" | "desc") {
  const dir = sortDir === "asc" ? 1 : -1;
  const text = (value: string | null) => (value ?? "").toLowerCase();
  return rows.slice().sort((a, b) => {
    if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
    if (sortKey === "category") return text(a.categoryName).localeCompare(text(b.categoryName)) * dir;
    if (sortKey === "code") return text(a.code).localeCompare(text(b.code), undefined, { numeric: true }) * dir;
    return text(a.name).localeCompare(text(b.name)) * dir;
  });
}

export function exportLibrarySubjects(rows: LibrarySubjectRow[], format: "copy" | "excel" | "csv") {
  materialCsv(
    [
      ["SL", "Subject", "Category Name", "Subject Code"],
      ...rows.map((row, index) => [String(index + 1), row.name, row.categoryName ?? "", row.code]),
    ],
    format,
    "library-subjects",
  );
}
