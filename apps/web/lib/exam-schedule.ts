export type ExamScheduleRow = {
  id: string;
  typeId: string;
  examName: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  room: string;
};

export type ExamScheduleDraft = {
  id: string;
  subjectId: string;
  subjectName: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  room: string;
};

export function scheduleQuery(typeId: string, classId: string, sectionId: string) {
  const params = new URLSearchParams();
  if (typeId) params.set("typeId", typeId);
  if (classId) params.set("classId", classId);
  if (sectionId) params.set("sectionId", sectionId);
  const query = params.toString();
  return query ? `?${query}` : "";
}
