import { materialCsv } from "@/lib/study-materials";

export type QuestionGroupRow = { id: string; name: string; description: string | null };
export type QuestionGroupSort = "title" | "action";

export const QUESTION_GROUP_PAGE_SIZE = 10;

export function searchQuestionGroups(rows: QuestionGroupRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => [row.name, row.description].join(" ").toLowerCase().includes(needle));
}

export function sortQuestionGroups(rows: QuestionGroupRow[], key: QuestionGroupSort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const left = a.name.toLowerCase();
    const right = b.name.toLowerCase();
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  if (key === "action") return dir === "asc" ? copy : copy.reverse();
  return copy;
}

export function exportQuestionGroups(rows: QuestionGroupRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv([["Title"], ...rows.map((row) => [row.name])], format, filename);
}
