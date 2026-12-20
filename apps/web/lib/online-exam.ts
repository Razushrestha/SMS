import { materialCsv } from "@/lib/study-materials";
import { today } from "@/lib/dates";

export type OnlineExamRow = {
  id: string;
  name: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  examDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  minimumPercentage: string;
  instruction: string;
  autoMarkRegister: boolean;
  status: string;
};

export type OnlineExamForm = ReturnType<typeof emptyOnlineExam>;

export type OnlineExamSort = "title" | "class" | "subject" | "date" | "duration" | "percent" | "status";

export const ONLINE_EXAM_PAGE_SIZE = 10;

export function clockNow(offsetMinutes = 0) {
  const date = new Date(Date.now() + offsetMinutes * 60000);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function emptyOnlineExam() {
  const day = today();
  return {
    title: "",
    classId: "",
    subjectId: "",
    sectionId: "",
    examDate: day,
    endDate: day,
    startTime: clockNow(),
    endTime: clockNow(60),
    minimumPercentage: "",
    instruction: "",
    autoMarkRegister: false,
  };
}

export function classSectionLabel(className: string | null | undefined, sectionName: string | null | undefined) {
  if (!className) return "";
  return sectionName ? `${className} (${sectionName})` : className;
}

export function durationLabel(minutes: number) {
  if (!Number.isFinite(minutes) || minutes <= 0) return "-";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function percentLabel(value: string | number | null | undefined) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  return Number.isInteger(n) ? `${n}%` : `${n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}%`;
}

export function searchOnlineExams(rows: OnlineExamRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [
      row.name,
      classSectionLabel(row.className, row.sectionName),
      row.subjectName,
      row.examDate,
      durationLabel(row.durationMinutes),
      percentLabel(row.minimumPercentage),
      row.status,
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

function sortValue(row: OnlineExamRow, key: OnlineExamSort) {
  if (key === "class") return classSectionLabel(row.className, row.sectionName).toLowerCase();
  if (key === "subject") return row.subjectName.toLowerCase();
  if (key === "date") return `${row.examDate} ${row.startTime}`;
  if (key === "duration") return row.durationMinutes;
  if (key === "percent") return Number(row.minimumPercentage);
  if (key === "status") return row.status.toLowerCase();
  return row.name.toLowerCase();
}

export function sortOnlineExams(rows: OnlineExamRow[], key: OnlineExamSort, dir: "asc" | "desc") {
  return [...rows].sort((a, b) => {
    const left = sortValue(a, key);
    const right = sortValue(b, key);
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
}

export function onlineExamBody(form: OnlineExamForm) {
  return {
    name: form.title.trim(),
    classId: form.classId,
    subjectId: form.subjectId,
    sectionId: form.sectionId,
    examDate: form.examDate,
    endDate: form.endDate,
    startTime: form.startTime,
    endTime: form.endTime,
    minimumPercentage: form.minimumPercentage,
    instruction: form.instruction.trim(),
    autoMarkRegister: form.autoMarkRegister,
  };
}

export function formFromOnlineExam(row: OnlineExamRow): OnlineExamForm {
  return {
    title: row.name,
    classId: row.classId,
    subjectId: row.subjectId,
    sectionId: row.sectionId,
    examDate: row.examDate,
    endDate: row.endDate || row.examDate,
    startTime: row.startTime,
    endTime: row.endTime,
    minimumPercentage: String(Number(row.minimumPercentage)),
    instruction: row.instruction ?? "",
    autoMarkRegister: row.autoMarkRegister,
  };
}

export function exportOnlineExams(rows: OnlineExamRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["Title", "Class (Section)", "Subject", "Exam Date", "Duration", "Minimum Percentage", "Status"],
      ...rows.map((row) => [
        row.name,
        classSectionLabel(row.className, row.sectionName),
        row.subjectName,
        row.examDate,
        durationLabel(row.durationMinutes),
        percentLabel(row.minimumPercentage),
        row.status,
      ]),
    ],
    format,
    filename,
  );
}
