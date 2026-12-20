export type ExamOption = { id: string; name: string; startDate: string; endDate: string; status: string };
export type ClassOption = { id: string; name: string };
export type ExamStudent = {
  id: string;
  registrationNo: string;
  name: string;
  rollNo: string | null;
  classId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  status: string;
  gender?: string | null;
  fatherName?: string | null;
  categoryName?: string | null;
  photoUrl?: string | null;
};

export function activeExamStudents(rows: ExamStudent[], classId: string) {
  return rows.filter((row) => row.status === "active" && (!classId || row.classId === classId));
}

export function admitCardStudents(rows: ExamStudent[], classId: string, sectionId: string) {
  return rows.filter(
    (row) =>
      row.status === "active" &&
      row.classId === classId &&
      (!sectionId || row.sectionId === sectionId || !row.sectionId),
  );
}

export function genderLabel(value: string | null | undefined) {
  if (value === "male") return "Male";
  if (value === "female") return "Female";
  if (value === "other") return "Others";
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function classSectionLabel(className: string, sectionName: string | null | undefined) {
  return sectionName ? `${className} (${sectionName})` : className;
}

export function seatLabel(index: number) {
  return String(index + 1).padStart(2, "0");
}

export function usableLogo(url: string | null | undefined) {
  if (!url) return false;
  if (url.startsWith("data:") && url.length < 800) return false;
  return true;
}
