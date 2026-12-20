import { materialCsv } from "@/lib/study-materials";

export type QuestionBankRow = {
  id: string;
  question: string;
  marks: number;
  questionType: string;
  groupId: string;
  groupName: string;
  classId: string | null;
  className: string | null;
  sectionId: string | null;
  sectionName: string | null;
};

export type QuestionBankSort = "group" | "class" | "question" | "type" | "action";

export const QUESTION_BANK_PAGE_SIZE = 10;

export const QUESTION_TYPES = ["Multiple Choice", "True False", "Fill in the blanks", "Short Answer", "Descriptive"];

export function classSectionLabel(className: string | null | undefined, sectionName: string | null | undefined) {
  if (!className) return "";
  return sectionName ? `${className} (${sectionName})` : className;
}

export function searchQuestionBank(rows: QuestionBankRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.groupName, classSectionLabel(row.className, row.sectionName), row.question, row.questionType, row.marks].join(" ").toLowerCase().includes(needle),
  );
}

export function sortQuestionBank(rows: QuestionBankRow[], key: QuestionBankSort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const left =
      key === "class"
        ? classSectionLabel(a.className, a.sectionName).toLowerCase()
        : key === "question"
          ? a.question.toLowerCase()
          : key === "type"
            ? a.questionType.toLowerCase()
            : a.groupName.toLowerCase();
    const right =
      key === "class"
        ? classSectionLabel(b.className, b.sectionName).toLowerCase()
        : key === "question"
          ? b.question.toLowerCase()
          : key === "type"
            ? b.questionType.toLowerCase()
            : b.groupName.toLowerCase();
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportQuestionBank(rows: QuestionBankRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["Group", "Class (Section)", "Question", "Type", "Marks"],
      ...rows.map((row) => [row.groupName, classSectionLabel(row.className, row.sectionName), row.question, row.questionType, String(row.marks)]),
    ],
    format,
    filename,
  );
}
