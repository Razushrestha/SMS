import { materialCsv } from "@/lib/study-materials";

export type DormitoryTypeOption = { id: string; name: string; description?: string | null };

export type DormitoryTypeRow = {
  id: string;
  name: string;
  description: string | null;
};

export type DormitoryTypeSort = "sl" | "name" | "description";

export const DORMITORY_TYPE_PAGE_SIZE = 10;

export function searchDormitoryTypes(rows: DormitoryTypeRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => [row.name, row.description].join(" ").toLowerCase().includes(needle));
}

export function sortDormitoryTypes(rows: DormitoryTypeRow[], key: DormitoryTypeSort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const pair = key === "description" ? [a.description ?? "", b.description ?? ""] : [a.name, b.name];
    const left = pair[0].toLowerCase();
    const right = pair[1].toLowerCase();
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportDormitoryTypes(rows: DormitoryTypeRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Room Type", "Description"],
      ...rows.map((row, index) => [String(index + 1), row.name, row.description ?? ""]),
    ],
    format,
    filename,
  );
}

export type DormitoryRow = {
  id: string;
  name: string;
  address: string | null;
  intake: number;
  description: string | null;
  typeId: string | null;
  typeName: string | null;
};

export type DormitorySort = "sl" | "name" | "type" | "address" | "intake";

export const DORMITORY_PAGE_SIZE = 10;

export function searchDormitories(rows: DormitoryRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.name, row.typeName, row.address, row.intake, row.description].join(" ").toLowerCase().includes(needle),
  );
}

export function sortDormitories(rows: DormitoryRow[], key: DormitorySort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const pair =
      key === "intake"
        ? [a.intake, b.intake]
        : key === "type"
          ? [a.typeName ?? "", b.typeName ?? ""]
          : key === "address"
            ? [a.address ?? "", b.address ?? ""]
            : [a.name, b.name];
    const left = typeof pair[0] === "string" ? pair[0].toLowerCase() : pair[0];
    const right = typeof pair[1] === "string" ? pair[1].toLowerCase() : pair[1];
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportDormitories(rows: DormitoryRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Dormitory Name", "Type", "Address", "Intake"],
      ...rows.map((row, index) => [
        String(index + 1),
        row.name,
        row.typeName ?? "",
        row.address ?? "",
        String(row.intake ?? 0),
      ]),
    ],
    format,
    filename,
  );
}

export type DormitoryOption = { id: string; name: string };

export type DormitoryRoomRow = {
  id: string;
  name: string;
  capacity: number;
  costPerBed: string;
  description: string | null;
  dormitoryId: string;
  dormitoryName: string;
  typeId: string | null;
  typeName: string | null;
};

export type DormitoryRoomSort = "sl" | "dormitory" | "room" | "type" | "beds" | "cost";

export const DORMITORY_ROOM_PAGE_SIZE = 10;

export function formatBedCost(value: string | number | null | undefined) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "0";
  return Number.isInteger(parsed) ? String(parsed) : parsed.toFixed(2);
}

export function searchDormitoryRooms(rows: DormitoryRoomRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.dormitoryName, row.name, row.typeName, row.capacity, formatBedCost(row.costPerBed), row.description]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

export function sortDormitoryRooms(rows: DormitoryRoomRow[], key: DormitoryRoomSort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const pair =
      key === "beds"
        ? [a.capacity, b.capacity]
        : key === "cost"
          ? [Number(a.costPerBed), Number(b.costPerBed)]
          : key === "room"
            ? [a.name, b.name]
            : key === "type"
              ? [a.typeName ?? "", b.typeName ?? ""]
              : [a.dormitoryName, b.dormitoryName];
    const left = typeof pair[0] === "string" ? pair[0].toLowerCase() : pair[0];
    const right = typeof pair[1] === "string" ? pair[1].toLowerCase() : pair[1];
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportDormitoryRooms(rows: DormitoryRoomRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Dormitory", "Room Number", "Room Type", "No. Of Bed", "Cost Per Bed ($)"],
      ...rows.map((row, index) => [
        String(index + 1),
        row.dormitoryName,
        row.name,
        row.typeName ?? "",
        String(row.capacity),
        formatBedCost(row.costPerBed),
      ]),
    ],
    format,
    filename,
  );
}
