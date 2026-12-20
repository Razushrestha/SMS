"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  ASSIGN_VEHICLE_PAGE_SIZE,
  assignedVehicleRows,
  exportAssignedVehicles,
  searchAssignedVehicles,
  sortAssignedVehicles,
  type AssignRouteOption,
  type AssignVehicleOption,
  type AssignedVehicleRow,
  type AssignedVehicleSort,
} from "@/lib/transport-assign";

type VehicleHome = { vehicles: AssignVehicleOption[] };

export default function AssignVehiclePage() {
  const [routes, setRoutes] = useState<AssignRouteOption[]>([]);
  const [vehicles, setVehicles] = useState<AssignVehicleOption[]>([]);
  const [routeId, setRouteId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [editing, setEditing] = useState<AssignedVehicleRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<AssignedVehicleSort>("route");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [routeRows, home] = await Promise.all([api<AssignRouteOption[]>("/transport/routes"), api<VehicleHome>("/transport/vehicles")]);
    setRoutes(routeRows);
    setVehicles(home.vehicles);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const rows = useMemo(() => assignedVehicleRows(routes), [routes]);
  const filtered = useMemo(
    () => sortAssignedVehicles(searchAssignedVehicles(rows, quick), sortKey, sortDir),
    [rows, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / ASSIGN_VEHICLE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * ASSIGN_VEHICLE_PAGE_SIZE, page * ASSIGN_VEHICLE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: AssignedVehicleSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: AssignedVehicleSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setRouteId("");
    setVehicleId("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!routeId || !vehicleId) {
      setError("Route and vehicle are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/transport/routes/${routeId}`, { method: "PATCH", body: JSON.stringify({ vehicleId }) });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign the vehicle.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: AssignedVehicleRow) {
    setEditing(row);
    setRouteId(row.id);
    setVehicleId(row.vehicleId);
    setMenuId(null);
  }

  async function remove(row: AssignedVehicleRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/transport/routes/${row.id}`, { method: "PATCH", body: JSON.stringify({ vehicleId: "" }) });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the assignment.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page bc-page tr-page ta-page">
      <div className="aq-top">
        <h1>Assign Vehicle</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Transport</span>
          <span>|</span>
          <strong>Assign Vehicle</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Assign Vehicle" : "Add Assign Vehicle"}</h2>
          </div>
          <label className="sa-field">
            <select value={routeId} onChange={(event) => setRouteId(event.target.value)} required>
              <option value="">Select Route *</option>
              {routes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <div className="sa-radios ta-radios">
            <span>
              Vehicle <i>*</i>
            </span>
            {vehicles.length === 0 ? <p className="ta-empty">Add a vehicle first.</p> : null}
            {vehicles.map((row) => (
              <label key={row.id}>
                <input
                  type="radio"
                  name="vehicle"
                  checked={vehicleId === row.id}
                  onChange={() => setVehicleId(row.id)}
                  required
                />
                {row.plate}
              </label>
            ))}
          </div>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy || vehicles.length === 0}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Assigned Vehicle List</h2>
            <label className="aq-quick">
              <i className="fa-solid fa-magnifying-glass" />
              <input
                value={quick}
                onChange={(event) => {
                  setQuick(event.target.value);
                  setPage(1);
                }}
                placeholder="SEARCH"
              />
            </label>
            <div className="vb-exports">
              <button type="button" title="Copy" onClick={() => exportAssignedVehicles(filtered, "copy", "assigned-vehicles")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportAssignedVehicles(filtered, "excel", "assigned-vehicles")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportAssignedVehicles(filtered, "csv", "assigned-vehicles")}>
                <i className="fa-light fa-file-csv" />
              </button>
              <button type="button" title="PDF" onClick={() => window.print()}>
                <i className="fa-light fa-file-pdf" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
              </button>
            </div>
          </div>
          <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>{sortHead("route", "Route")}</th>
                  <th>{sortHead("vehicle", "Vehicle")}</th>
                  <th>
                    <span className="sec-sort">
                      Action <i className="fa-solid fa-sort" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={3}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.routeName}</td>
                      <td>{row.vehiclePlate}</td>
                      <td>
                        <div className="sec-pick">
                          <button
                            className="cl-select"
                            type="button"
                            onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}
                          >
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button type="button" onClick={() => editItem(row)}>
                                Edit
                              </button>
                              <button type="button" onClick={() => void remove(row)}>
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * ASSIGN_VEHICLE_PAGE_SIZE + 1} to{" "}
              {Math.min(page * ASSIGN_VEHICLE_PAGE_SIZE, filtered.length)} of {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
                <button className={n === page ? "is-on" : undefined} key={n} type="button" onClick={() => setPage(n)}>
                  {n}
                </button>
              ))}
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
