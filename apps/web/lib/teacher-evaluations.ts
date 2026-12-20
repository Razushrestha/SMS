import { materialCsv } from "@/lib/study-materials";

export type TeacherEvaluationRow = {
  id: string;
  staffCode: string;
  teacherName: string;
  submittedBy: string;
  className: string;
  sectionName: string | null;
  subjectName: string | null;
  rating: string;
  comment: string;
  status: string;
};

export type TeacherEvaluationSort =
  | "staffCode"
  | "teacherName"
  | "submittedBy"
  | "className"
  | "rating"
  | "comment"
  | "status"
  | "action";

export const EVALUATION_PAGE_SIZE = 10;

export const EVALUATION_SUBMITTERS = [
  { value: "student", label: "Student" },
  { value: "parent", label: "Parent" },
  { value: "teacher", label: "Teacher" },
  { value: "admin", label: "Admin" },
];

export function evaluationSubmitterLabel(value: string) {
  return EVALUATION_SUBMITTERS.find((item) => item.value === value)?.label ?? value;
}

export function evaluationClassLabel(row: Pick<TeacherEvaluationRow, "className" | "sectionName">) {
  if (!row.sectionName) return row.className;
  return `${row.className}(${row.sectionName})`;
}

export function evaluationStatusLabel(value: string) {
  if (value === "approved") return "Approved";
  if (value === "pending") return "Pending";
  return value;
}

function sortValue(row: TeacherEvaluationRow, key: TeacherEvaluationSort) {
  if (key === "submittedBy") return evaluationSubmitterLabel(row.submittedBy);
  if (key === "className") return evaluationClassLabel(row);
  if (key === "status") return evaluationStatusLabel(row.status);
  if (key === "action") return row.teacherName;
  return String(row[key] ?? "");
}

export function searchEvaluations(rows: TeacherEvaluationRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    `${row.staffCode} ${row.teacherName} ${evaluationSubmitterLabel(row.submittedBy)} ${evaluationClassLabel(row)} ${row.rating} ${row.comment} ${evaluationStatusLabel(row.status)}`
      .toLowerCase()
      .includes(needle),
  );
}

export function sortEvaluations(rows: TeacherEvaluationRow[], key: TeacherEvaluationSort, dir: "asc" | "desc") {
  return [...rows].sort((a, b) => {
    const cmp = sortValue(a, key).localeCompare(sortValue(b, key), undefined, { numeric: true, sensitivity: "base" });
    return dir === "asc" ? cmp : -cmp;
  });
}

export function exportEvaluations(rows: TeacherEvaluationRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["Staff Id", "Teacher Name", "Submitted By", "Class(Section)", "Rating", "Comment", "Status"],
      ...rows.map((row) => [
        row.staffCode,
        row.teacherName,
        evaluationSubmitterLabel(row.submittedBy),
        evaluationClassLabel(row),
        row.rating,
        row.comment,
        evaluationStatusLabel(row.status),
      ]),
    ],
    format,
    filename,
  );
}
