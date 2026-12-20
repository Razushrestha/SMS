import { attendanceQuery, subjectsForAttendance, subjectsForMarksheet, type ExamSetupOption } from "@/lib/exam-attendance";

export type { ExamSetupOption };

export const registerQuery = attendanceQuery;
export const subjectsForRegister = subjectsForAttendance;
export { subjectsForMarksheet };

export type ExamRegisterRow = {
  id: string;
  typeId: string;
  examName: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  studentId: string;
  studentName: string;
  registrationNo: string;
  rollNo: string | null;
  obtained: string;
  parts: Record<string, string>;
};

export type ExamRegisterDist = { id: string; title: string; marks: string };

export type ExamRegisterDraftRow = {
  id: string;
  studentId: string;
  studentName: string;
  registrationNo: string;
  rollNo: string;
  obtained: string;
  parts: Record<string, string>;
};

export type ExamRegisterDraft = {
  examMark: string;
  distributions: ExamRegisterDist[];
  rows: ExamRegisterDraftRow[];
};
