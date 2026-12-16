export type LessonPlanRow = {
  id: string;
  teacherId: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  lessonId: string;
  lessonName: string;
  planDate: string;
  lecture: string | null;
  topics: Array<{ id: string; name: string }>;
  topicNames: string;
  status: string;
};

export const LESSON_PLAN_PAGE_SIZE = 10;

export function lessonPlanStatusLabel(value: string) {
  return value === "complete" ? "Complete" : "Incomplete";
}

export function activeStaff<T extends { status: string }>(people: T[]) {
  return people.filter((person) => person.status !== "inactive");
}
