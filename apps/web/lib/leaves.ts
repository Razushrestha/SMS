import { materialCsv } from "@/lib/study-materials";
import { staffRoles } from "@/lib/school";

export type LeaveType = { id: string; name: string };
export type LeaveTypeSort = "type" | "action";

export function searchLeaveTypes(rows: LeaveType[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => row.name.toLowerCase().includes(needle));
}

export function sortLeaveTypes(rows: LeaveType[], key: LeaveTypeSort, dir: "asc" | "desc") {
  const copy = [...rows].sort((a, b) => {
    const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    return dir === "asc" ? cmp : -cmp;
  });
  if (key === "action") return dir === "asc" ? copy : [...copy].reverse();
  return copy;
}

export function exportLeaveTypes(rows: LeaveType[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv([["Type"], ...rows.map((row) => [row.name])], format, filename);
}

export type LeaveBalance = {
  typeId: string;
  type: string;
  remainingDays: number;
  extraTaken: number;
  leaveTaken: number;
  leaveDays: number;
};

export type LeaveRow = {
  id: string;
  name?: string;
  type: string;
  fromDate: string;
  toDate: string;
  applyDate: string;
  status: string;
  reason: string;
  fileName: string | null;
  days: number;
};

export type LeaveSort = "si" | "name" | "type" | "fromDate" | "toDate" | "applyDate" | "status" | "action";

export const LEAVE_PAGE_SIZE = 10;

export const leaveDefineRoles = [
  { value: "admin", label: "Admin" },
  ...staffRoles,
  { value: "student", label: "Student" },
];

export function leaveDefineRoleLabel(value: string) {
  return leaveDefineRoles.find((role) => role.value === value)?.label ?? value;
}

export type LeaveDefineRow = {
  id: string;
  staffRole: string;
  typeId: string;
  leaveType: string;
  days: number;
};

export type LeaveDefineSort = "user" | "role" | "leaveType" | "days" | "action";

export function searchLeaveDefines(rows: LeaveDefineRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    `All ${leaveDefineRoleLabel(row.staffRole)} ${row.leaveType} ${row.days}`.toLowerCase().includes(needle),
  );
}

function defineSortValue(row: LeaveDefineRow, key: LeaveDefineSort) {
  if (key === "user" || key === "action") return "All";
  if (key === "role") return leaveDefineRoleLabel(row.staffRole);
  if (key === "days") return String(row.days);
  return row.leaveType;
}

export function sortLeaveDefines(rows: LeaveDefineRow[], key: LeaveDefineSort, dir: "asc" | "desc") {
  return [...rows].sort((a, b) => {
    const cmp = defineSortValue(a, key).localeCompare(defineSortValue(b, key), undefined, { numeric: true, sensitivity: "base" });
    return dir === "asc" ? cmp : -cmp;
  });
}

export function exportLeaveDefines(rows: LeaveDefineRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["User", "Role", "Leave Type", "Days"],
      ...rows.map((row) => ["All", leaveDefineRoleLabel(row.staffRole), row.leaveType, String(row.days)]),
    ],
    format,
    filename,
  );
}

export function leaveStatusLabel(value: string) {
  if (value === "approved") return "Approved";
  if (value === "rejected") return "Rejected";
  return "Pending";
}

export function formatLeaveDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return `${match[2]}/${match[3]}/${match[1]}`;
}

export function searchLeaves(rows: LeaveRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    `${row.name ?? ""} ${row.type} ${row.fromDate} ${row.toDate} ${row.applyDate} ${leaveStatusLabel(row.status)} ${row.reason}`
      .toLowerCase()
      .includes(needle),
  );
}

function sortValue(row: LeaveRow, key: LeaveSort) {
  if (key === "status") return leaveStatusLabel(row.status);
  if (key === "action" || key === "si") return row.name ?? row.type;
  if (key === "name") return row.name ?? "";
  return String(row[key] ?? "");
}

export function sortLeaves(rows: LeaveRow[], key: LeaveSort, dir: "asc" | "desc") {
  return [...rows].sort((a, b) => {
    const cmp = sortValue(a, key).localeCompare(sortValue(b, key), undefined, { numeric: true, sensitivity: "base" });
    return dir === "asc" ? cmp : -cmp;
  });
}

export function exportLeaves(rows: LeaveRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SI", "Name", "Type", "From", "To", "Apply Date", "Status"],
      ...rows.map((row, index) => [
        String(index + 1),
        row.name ?? "",
        row.type,
        formatLeaveDate(row.fromDate),
        formatLeaveDate(row.toDate),
        formatLeaveDate(row.applyDate),
        leaveStatusLabel(row.status),
      ]),
    ],
    format,
    filename,
  );
}
