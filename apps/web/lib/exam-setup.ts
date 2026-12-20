import { materialCsv } from "@/lib/study-materials";

export type ExamTypeRow = {
  id: string;
  name: string;
  averagePassing: boolean;
  averageMark: string;
};

export type ExamTypeSort = "sl" | "name" | "passing" | "mark";

export const EXAM_TYPE_PAGE_SIZE = 10;

export function searchExamTypes(rows: ExamTypeRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.name, row.averagePassing ? "yes" : "no", row.averageMark].join(" ").toLowerCase().includes(needle),
  );
}

export function sortExamTypes(rows: ExamTypeRow[], key: ExamTypeSort, dir: "asc" | "desc") {
  if (key === "sl") return dir === "asc" ? rows : [...rows].reverse();
  const copy = [...rows];
  copy.sort((a, b) => {
    const left = key === "passing" ? Number(a.averagePassing) : key === "mark" ? Number(a.averageMark) : a.name.toLowerCase();
    const right = key === "passing" ? Number(b.averagePassing) : key === "mark" ? Number(b.averageMark) : b.name.toLowerCase();
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportExamTypes(rows: ExamTypeRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Exam Name", "Is Average Passing Exam", "Average Mark"],
      ...rows.map((row, index) => [String(index + 1), row.name, row.averagePassing ? "Yes" : "No", row.averageMark]),
    ],
    format,
    filename,
  );
}

export type ExamSetupDist = { title: string; marks: string };

export type ExamSetupRow = {
  id: string;
  typeId: string;
  examTitle: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  examMark: string;
  distributions: ExamSetupDist[];
};

export type ExamSetupSort = "sl" | "title" | "class" | "section" | "subject" | "mark";

export const EXAM_SETUP_PAGE_SIZE = 10;

export function searchExamSetups(rows: ExamSetupRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.examTitle, row.className, row.sectionName, row.subjectName, row.examMark, ...row.distributions.map((item) => item.title)]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

export function sortExamSetups(rows: ExamSetupRow[], key: ExamSetupSort, dir: "asc" | "desc") {
  if (key === "sl") return dir === "asc" ? rows : [...rows].reverse();
  const copy = [...rows];
  copy.sort((a, b) => {
    const pair =
      key === "class"
        ? [a.className, b.className]
        : key === "section"
          ? [a.sectionName, b.sectionName]
          : key === "subject"
            ? [a.subjectName, b.subjectName]
            : key === "mark"
              ? [Number(a.examMark), Number(b.examMark)]
              : [a.examTitle.toLowerCase(), b.examTitle.toLowerCase()];
    if (pair[0] < pair[1]) return dir === "asc" ? -1 : 1;
    if (pair[0] > pair[1]) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportExamSetups(rows: ExamSetupRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Exam Title", "Class", "Section", "Subject", "Total Mark", "Mark Distribution"],
      ...rows.map((row, index) => [
        String(index + 1),
        row.examTitle,
        row.className,
        row.sectionName,
        row.subjectName,
        String(Number(row.examMark)),
        row.distributions.map((item) => `${item.title} ${Number(item.marks)}`).join(" | ") || "0",
      ]),
    ],
    format,
    filename,
  );
}
