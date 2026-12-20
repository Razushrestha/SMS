import { materialCsv } from "@/lib/study-materials";

export type ExamGradeRow = {
  id: string;
  name: string;
  gpa: string;
  percentFrom: string;
  percentTo: string;
  gpaFrom: string;
  gpaTo: string;
  description: string;
};

export type ExamGradeSort = "sl" | "name" | "gpa" | "percent" | "gpaRange";

export const EXAM_GRADE_PAGE_SIZE = 10;

export function formatMark(value: string | number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function percentRange(row: ExamGradeRow) {
  return `${formatMark(row.percentFrom)}-${formatMark(row.percentTo)}%`;
}

export function gpaRange(row: ExamGradeRow) {
  return `${formatMark(row.gpaFrom)}-${Number(row.gpaTo).toFixed(2)}`;
}

export function searchExamGrades(rows: ExamGradeRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.name, formatMark(row.gpa), percentRange(row), gpaRange(row), row.description].join(" ").toLowerCase().includes(needle),
  );
}

export function sortExamGrades(rows: ExamGradeRow[], key: ExamGradeSort, dir: "asc" | "desc") {
  if (key === "sl") return dir === "asc" ? rows : [...rows].reverse();
  const copy = [...rows];
  copy.sort((a, b) => {
    const left = key === "name" ? a.name.toLowerCase() : key === "gpa" ? Number(a.gpa) : key === "percent" ? Number(a.percentFrom) : Number(a.gpaFrom);
    const right = key === "name" ? b.name.toLowerCase() : key === "gpa" ? Number(b.gpa) : key === "percent" ? Number(b.percentFrom) : Number(b.gpaFrom);
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportExamGrades(rows: ExamGradeRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Grade", "GPA", "Percent (From-To)", "GPA (From-To)"],
      ...rows.map((row, index) => [String(index + 1), row.name, formatMark(row.gpa), percentRange(row), gpaRange(row)]),
    ],
    format,
    filename,
  );
}
