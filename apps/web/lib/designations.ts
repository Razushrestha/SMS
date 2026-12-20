import { materialCsv } from "@/lib/study-materials";

export type DesignationRow = { id: string; name: string };
export type DesignationSort = "title" | "action";

export const DESIGNATION_PAGE_SIZE = 10;

export function searchDesignations(rows: DesignationRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => row.name.toLowerCase().includes(needle));
}

export function sortDesignations(rows: DesignationRow[], key: DesignationSort, dir: "asc" | "desc") {
  const copy = [...rows].sort((a, b) => {
    const left = a.name.toLowerCase();
    const right = b.name.toLowerCase();
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  if (key === "action") return dir === "asc" ? copy : copy.reverse();
  return copy;
}

export function exportDesignations(rows: DesignationRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv([["Designation"], ...rows.map((row) => [row.name])], format, filename);
}
