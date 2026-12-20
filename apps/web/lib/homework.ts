import { materialCsv, materialPrettyDate } from "@/lib/study-materials";
import { today } from "@/lib/dates";

export type HomeworkSubject = { id: string; name: string };

export type HomeworkRow = {
  id: string;
  homeworkDate: string;
  submissionDate: string;
  evaluationDate: string | null;
  marks: number;
  classId: string;
  className: string;
  sectionId: string | null;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  setByEmployeeId: string | null;
  teacherName: string;
  detail: string;
  attachmentName: string | null;
};

export type HomeworkForm = {
  date: string;
  submissionDate: string;
  marks: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  detail: string;
};

export type HomeworkFilters = {
  classId?: string;
  subjectId?: string;
  sectionId?: string;
  date?: string;
};

export type HomeworkSort =
  | "sl"
  | "class"
  | "section"
  | "subject"
  | "marks"
  | "homeworkDate"
  | "submissionDate"
  | "evaluationDate"
  | "createdBy";

export const HOMEWORK_PAGE_SIZE = 10;
export const HOMEWORK_FILE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"];
export const HOMEWORK_MAX_BYTES = 500 * 1024;
export const HOMEWORK_FILE_HINT = "JPG, PNG, GIF, WEBP, or PDF, 500 KB or smaller";

export const emptyHomeworkForm = (): HomeworkForm => ({
  date: today(),
  submissionDate: today(),
  marks: "",
  classId: "",
  sectionId: "",
  subjectId: "",
  detail: "",
});

export function homeworkQuery(filters?: HomeworkFilters) {
  const params = new URLSearchParams();
  if (filters?.classId) params.set("classId", filters.classId);
  if (filters?.subjectId) params.set("subjectId", filters.subjectId);
  if (filters?.sectionId) params.set("sectionId", filters.sectionId);
  if (filters?.date) params.set("date", filters.date);
  const query = params.toString();
  return `/learning/homework${query ? `?${query}` : ""}`;
}

export function createdByLabel(name: string) {
  return name.trim().toLowerCase() === "admin" ? "admin" : name;
}

export function sortHomework(rows: HomeworkRow[], sortKey: HomeworkSort, sortDir: "asc" | "desc") {
  const dir = sortDir === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (sortKey === "class") return a.className.localeCompare(b.className) * dir;
    if (sortKey === "section") return (a.sectionName || "").localeCompare(b.sectionName || "") * dir;
    if (sortKey === "subject") return a.subjectName.localeCompare(b.subjectName) * dir;
    if (sortKey === "marks") return (Number(a.marks) - Number(b.marks)) * dir;
    if (sortKey === "submissionDate") return (a.submissionDate || "").localeCompare(b.submissionDate || "") * dir;
    if (sortKey === "evaluationDate") return (a.evaluationDate || "").localeCompare(b.evaluationDate || "") * dir;
    if (sortKey === "createdBy") return createdByLabel(a.teacherName).localeCompare(createdByLabel(b.teacherName)) * dir;
    if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
    return (a.homeworkDate || "").localeCompare(b.homeworkDate || "") * dir;
  });
}

export function searchHomework(rows: HomeworkRow[], quick: string) {
  const needle = quick.trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) =>
    `${row.detail} ${row.className} ${row.sectionName} ${row.subjectName} ${row.teacherName} ${row.marks}`.toLowerCase().includes(needle),
  );
}

export function formFromHomework(row: HomeworkRow): HomeworkForm {
  return {
    date: row.homeworkDate.slice(0, 10),
    submissionDate: (row.submissionDate || row.homeworkDate).slice(0, 10),
    marks: String(row.marks ?? ""),
    classId: row.classId,
    sectionId: row.sectionId ?? "",
    subjectId: row.subjectId,
    detail: row.detail,
  };
}

export async function encodeHomeworkFile(file: File) {
  if (!HOMEWORK_FILE_TYPES.includes(file.type) || file.size > HOMEWORK_MAX_BYTES) {
    return { error: `Attachment must be a ${HOMEWORK_FILE_HINT}` };
  }
  const data = await file.arrayBuffer();
  const bytes = new Uint8Array(data);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return { name: file.name, data: `data:${file.type};base64,${btoa(binary)}` };
}

export function exportHomework(rows: HomeworkRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SI", "Class", "Section", "Subject", "Marks", "Homework Date", "Submission Date", "Evaluation Date", "Created By", "Description"],
      ...rows.map((row, index) => [
        String(index + 1),
        row.className,
        row.sectionName || "",
        row.subjectName,
        String(row.marks ?? ""),
        materialPrettyDate(row.homeworkDate),
        materialPrettyDate(row.submissionDate),
        row.evaluationDate ? materialPrettyDate(row.evaluationDate) : "",
        createdByLabel(row.teacherName),
        row.detail,
      ]),
    ],
    format,
    filename,
  );
}
