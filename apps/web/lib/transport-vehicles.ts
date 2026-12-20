import { materialCsv } from "@/lib/study-materials";

export type TransportDriverOption = { id: string; name: string; phone: string };

export type TransportVehicleRow = {
  id: string;
  plate: string;
  model: string;
  yearMade: number | null;
  note: string | null;
  driverId: string | null;
  driverName: string | null;
  driverLicense: string | null;
  phone: string | null;
};

export type TransportVehicleSort = "plate" | "model" | "year" | "driver" | "license" | "phone";

export const TRANSPORT_VEHICLE_PAGE_SIZE = 10;

export function dash(value: string | number | null | undefined) {
  if (value === null || value === undefined || String(value).trim() === "") return "-";
  return String(value);
}

export function searchTransportVehicles(rows: TransportVehicleRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.plate, row.model, row.yearMade, row.driverName, row.driverLicense, row.phone, row.note]
      .map((value) => dash(value).toLowerCase())
      .some((value) => value.includes(needle)),
  );
}

export function sortTransportVehicles(rows: TransportVehicleRow[], key: TransportVehicleSort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const pair =
      key === "year"
        ? [a.yearMade ?? 0, b.yearMade ?? 0]
        : key === "model"
          ? [a.model, b.model]
          : key === "driver"
            ? [a.driverName ?? "", b.driverName ?? ""]
            : key === "license"
              ? [a.driverLicense ?? "", b.driverLicense ?? ""]
              : key === "phone"
                ? [a.phone ?? "", b.phone ?? ""]
                : [a.plate, b.plate];
    const left = typeof pair[0] === "string" ? pair[0].toLowerCase() : pair[0];
    const right = typeof pair[1] === "string" ? pair[1].toLowerCase() : pair[1];
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportTransportVehicles(rows: TransportVehicleRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["Vehicle No", "Model No", "Year Made", "Driver Name", "Driver License", "Phone"],
      ...rows.map((row) => [row.plate, row.model, dash(row.yearMade), dash(row.driverName), dash(row.driverLicense), dash(row.phone)]),
    ],
    format,
    filename,
  );
}
