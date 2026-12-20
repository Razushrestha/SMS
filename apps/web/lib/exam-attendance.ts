export type ExamAttendanceRow = {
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
  status: "present" | "absent" | string;
};

export type ExamAttendanceDraft = {
  id: string;
  studentId: string;
  studentName: string;
  registrationNo: string;
  rollNo: string;
  status: "present" | "absent" | string;
};

export type ExamSetupOption = {
  typeId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  subjectName: string;
};

export function attendanceQuery(typeId: string, classId: string, subjectId: string, sectionId: string) {
  const params = new URLSearchParams();
  if (typeId) params.set("typeId", typeId);
  if (classId) params.set("classId", classId);
  if (subjectId) params.set("subjectId", subjectId);
  if (sectionId) params.set("sectionId", sectionId);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function subjectsForMarksheet(setups: ExamSetupOption[], typeId: string, classId: string, sectionId: string) {
  if (!typeId) return [];
  const seen = new Set<string>();
  const list: Array<{ id: string; name: string }> = [];
  for (const row of setups) {
    if (row.typeId !== typeId) continue;
    if (classId && row.classId !== classId) continue;
    if (sectionId && row.sectionId !== sectionId) continue;
    if (seen.has(row.subjectId)) continue;
    seen.add(row.subjectId);
    list.push({ id: row.subjectId, name: row.subjectName });
  }
  return list;
}

export function subjectsForAttendance(setups: ExamSetupOption[], typeId: string, classId: string, sectionId: string) {
  if (!typeId || !classId) return [];
  const seen = new Set<string>();
  const list: Array<{ id: string; name: string }> = [];
  for (const row of setups) {
    if (row.typeId !== typeId) continue;
    if (row.classId !== classId) continue;
    if (sectionId && row.sectionId !== sectionId) continue;
    if (seen.has(row.subjectId)) continue;
    seen.add(row.subjectId);
    list.push({ id: row.subjectId, name: row.subjectName });
  }
  return list;
}
