import { materialCsv } from "@/lib/study-materials";
import { roleLabel } from "@/lib/school";

export type StaffDirectoryRow = {
  id: string;
  staffCode: string;
  name: string;
  phone: string;
  email: string | null;
  staffRole: string;
  status: string;
  photoUrl: string | null;
  department: string;
  designation: string;
};

export type StaffDirectorySort = "staffCode" | "name" | "staffRole" | "department" | "designation" | "phone" | "email" | "status" | "action";

export const STAFF_DIRECTORY_PAGE_SIZE = 10;

export function staffSortValue(row: StaffDirectoryRow, key: StaffDirectorySort) {
  if (key === "staffRole") return roleLabel(row.staffRole);
  if (key === "action") return row.name;
  return String(row[key] ?? "");
}

export function searchStaffDirectory(rows: StaffDirectoryRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    `${row.staffCode} ${row.name} ${roleLabel(row.staffRole)} ${row.department} ${row.designation} ${row.phone} ${row.email ?? ""} ${row.status}`
      .toLowerCase()
      .includes(needle),
  );
}

export function sortStaffDirectory(rows: StaffDirectoryRow[], key: StaffDirectorySort, dir: "asc" | "desc") {
  return [...rows].sort((a, b) => {
    const left = staffSortValue(a, key);
    const right = staffSortValue(b, key);
    const cmp = left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
    return dir === "asc" ? cmp : -cmp;
  });
}

export function exportStaffDirectory(rows: StaffDirectoryRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["Staff No", "Name", "Role", "Department", "Designation", "Mobile", "Email", "Status"],
      ...rows.map((row) => [
        row.staffCode,
        row.name,
        roleLabel(row.staffRole),
        row.department,
        row.designation,
        row.phone,
        row.email ?? "",
        row.status === "active" ? "Active" : "Inactive",
      ]),
    ],
    format,
    filename,
  );
}
