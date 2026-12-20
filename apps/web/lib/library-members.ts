import { materialCsv } from "@/lib/study-materials";

export type LibraryMemberRow = {
  id: string;
  studentId?: string | null;
  employeeId?: string | null;
  name: string;
  kind: string;
  memberNo: string | null;
  email: string | null;
  mobile: string | null;
  photoUrl?: string | null;
};

export type LibraryMemberSort = "sl" | "name" | "kind" | "memberNo" | "email" | "mobile";
export type LibraryMemberPerson = { id: string; name: string; registrationNo?: string; staffCode?: string };

export const LIBRARY_MEMBER_PAGE_SIZE = 10;
export const LIBRARY_MEMBER_TYPES = [
  { value: "student", label: "Student" },
  { value: "staff", label: "Staff" },
];

export function libraryMemberPersonLabel(row: LibraryMemberPerson) {
  const code = row.registrationNo || row.staffCode || "";
  return code ? `${code} — ${row.name}` : row.name;
}

export function availableLibraryPeople(people: LibraryMemberPerson[], members: LibraryMemberRow[], memberType: string) {
  return people.filter((person) =>
    !members.some((row) => (memberType === "staff" ? row.employeeId === person.id : row.studentId === person.id)),
  );
}

export function searchLibraryMembers(rows: LibraryMemberRow[], quick: string) {
  const needle = quick.trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) =>
    `${row.name} ${row.kind} ${row.memberNo ?? ""} ${row.email ?? ""} ${row.mobile ?? ""}`.toLowerCase().includes(needle),
  );
}

export function sortLibraryMembers(rows: LibraryMemberRow[], sortKey: LibraryMemberSort, sortDir: "asc" | "desc") {
  const dir = sortDir === "asc" ? 1 : -1;
  const text = (value: string | null) => (value ?? "").toLowerCase();
  return rows.slice().sort((a, b) => {
    if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
    if (sortKey === "kind") return text(a.kind).localeCompare(text(b.kind)) * dir;
    if (sortKey === "memberNo") return text(a.memberNo).localeCompare(text(b.memberNo), undefined, { numeric: true }) * dir;
    if (sortKey === "email") return text(a.email).localeCompare(text(b.email)) * dir;
    if (sortKey === "mobile") return text(a.mobile).localeCompare(text(b.mobile)) * dir;
    return text(a.name).localeCompare(text(b.name)) * dir;
  });
}

export function exportLibraryMembers(rows: LibraryMemberRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Name", "Member Type", "Member ID", "Email", "Mobile"],
      ...rows.map((row, index) => [
        String(index + 1),
        row.name,
        row.kind,
        row.memberNo ?? "",
        row.email ?? "",
        row.mobile ?? "",
      ]),
    ],
    format,
    filename,
  );
}
