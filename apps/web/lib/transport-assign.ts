import { materialCsv } from "@/lib/study-materials";

export type AssignVehicleOption = { id: string; plate: string };

export type AssignRouteOption = {
  id: string;
  name: string;
  vehicleId: string | null;
  vehiclePlate: string | null;
};

export type AssignedVehicleRow = {
  id: string;
  routeName: string;
  vehicleId: string;
  vehiclePlate: string;
};

export type AssignedVehicleSort = "route" | "vehicle";

export const ASSIGN_VEHICLE_PAGE_SIZE = 10;

export function assignedVehicleRows(routes: AssignRouteOption[]): AssignedVehicleRow[] {
  return routes
    .filter((row): row is AssignRouteOption & { vehicleId: string; vehiclePlate: string } => Boolean(row.vehicleId && row.vehiclePlate))
    .map((row) => ({ id: row.id, routeName: row.name, vehicleId: row.vehicleId, vehiclePlate: row.vehiclePlate }));
}

export function searchAssignedVehicles(rows: AssignedVehicleRow[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => row.routeName.toLowerCase().includes(needle) || row.vehiclePlate.toLowerCase().includes(needle));
}

export function sortAssignedVehicles(rows: AssignedVehicleRow[], key: AssignedVehicleSort, dir: "asc" | "desc") {
  const copy = [...rows];
  copy.sort((a, b) => {
    const left = (key === "vehicle" ? a.vehiclePlate : a.routeName).toLowerCase();
    const right = (key === "vehicle" ? b.vehiclePlate : b.routeName).toLowerCase();
    if (left < right) return dir === "asc" ? -1 : 1;
    if (left > right) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return copy;
}

export function exportAssignedVehicles(rows: AssignedVehicleRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [["Route", "Vehicle"], ...rows.map((row) => [row.routeName, row.vehiclePlate])],
    format,
    filename,
  );
}
