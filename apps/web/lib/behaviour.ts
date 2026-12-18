export type BehaviourIncident = {
  id: string;
  name: string;
  points: number;
  negative: boolean;
  description: string | null;
};

export type BehaviourAssignment = {
  id: string;
  incidentId: string;
  incidentName: string;
  incidentPoints: number;
  incidentNegative: boolean;
  incidentDescription: string | null;
  studentId: string;
  studentName?: string;
  assignedOn: string;
  note: string | null;
  studentComment: string | null;
  parentComment: string | null;
};

export type BehaviourSettings = {
  studentComment: boolean;
  parentComment: boolean;
  studentView: boolean;
  parentView: boolean;
};

export const defaultBehaviourSettings: BehaviourSettings = {
  studentComment: true,
  parentComment: true,
  studentView: true,
  parentView: true,
};

export type BehaviourStudent = {
  id: string;
  registrationNo: string;
  name: string;
  gender: string | null;
  rollNo?: string | null;
  academicSession: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  classId: string;
  sectionId: string | null;
  className: string;
  sectionName: string | null;
  smsPhone: string | null;
  status: string;
};

export const BEHAVIOUR_PAGE_SIZE = 10;

export function academicYearOptions(sessions: Array<string | null | undefined> = []) {
  const year = new Date().getFullYear();
  const defaults = [year - 1, year, year + 1].map((item) => `${item}(Jan-Dec)`);
  const extra = sessions.filter((item): item is string => Boolean(item && item.trim()));
  return [...new Set([...defaults, ...extra])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function genderLabel(value: string | null | undefined) {
  if (value === "male") return "Male";
  if (value === "female") return "Female";
  if (value === "other") return "Others";
  return "";
}

export function classSection(row: { className?: string | null; sectionName?: string | null }) {
  return `${row.className || ""}(${row.sectionName || ""})`;
}

export function incidentScore(row: Pick<BehaviourAssignment, "incidentPoints" | "incidentNegative">) {
  return row.incidentNegative ? -Number(row.incidentPoints || 0) : Number(row.incidentPoints || 0);
}

export function tallyAssignments(rows: BehaviourAssignment[]) {
  const map = new Map<string, { points: number; incidents: number }>();
  for (const row of rows) {
    const current = map.get(row.studentId) ?? { points: 0, incidents: 0 };
    current.points += incidentScore(row);
    current.incidents += 1;
    map.set(row.studentId, current);
  }
  return map;
}
