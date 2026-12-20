import { materialCsv } from "@/lib/study-materials";

export type DepartmentRow = { id: string; name: string };
export type DepartmentSort = "title" | "action";

export const DEPARTMENT_PAGE_SIZE = 10;

export function searchDepartments(rows: DepartmentRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => row.name.toLowerCase().includes(needle));
}

export function sortDepartments(rows: DepartmentRow[], key: DepartmentSort, dir: "asc" | "desc") {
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

export function exportDepartments(rows: DepartmentRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv([["Department"], ...rows.map((row) => [row.name])], format, filename);
}
