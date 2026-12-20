import { materialCsv } from "@/lib/study-materials";

export type TransportRouteRow = {
  id: string;
  name: string;
  fare: string;
};

export type TransportRouteSort = "sl" | "title" | "fare";

export const TRANSPORT_ROUTE_PAGE_SIZE = 10;

export function formatRouteFare(value: string | number | null | undefined) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "0.00";
  return parsed.toFixed(2);
}

export function searchTransportRoutes(rows: TransportRouteRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => row.name.toLowerCase().includes(needle) || formatRouteFare(row.fare).includes(needle));
}

export function sortTransportRoutes(rows: TransportRouteRow[], key: TransportRouteSort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const left = key === "fare" ? Number(a.fare) : a.name.toLowerCase();
    const right = key === "fare" ? Number(b.fare) : b.name.toLowerCase();
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportTransportRoutes(rows: TransportRouteRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [["SL", "Route Title", "Fare ($)"], ...rows.map((row, index) => [String(index + 1), row.name, formatRouteFare(row.fare)])],
    format,
    filename,
  );
}
