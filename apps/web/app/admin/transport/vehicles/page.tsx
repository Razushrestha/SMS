"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  TRANSPORT_VEHICLE_PAGE_SIZE,
  dash,
  exportTransportVehicles,
  searchTransportVehicles,
  sortTransportVehicles,
  type TransportDriverOption,
  type TransportVehicleRow,
  type TransportVehicleSort,
} from "@/lib/transport-vehicles";

type Home = { vehicles: TransportVehicleRow[]; drivers: TransportDriverOption[] };

export default function TransportVehiclesPage() {
  const [rows, setRows] = useState<TransportVehicleRow[]>([]);
  const [drivers, setDrivers] = useState<TransportDriverOption[]>([]);
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [yearMade, setYearMade] = useState("");
  const [driverId, setDriverId] = useState("");
  const [driverLicense, setDriverLicense] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<TransportVehicleRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<TransportVehicleSort>("plate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const home = await api<Home>("/transport/vehicles");
    setRows(home.vehicles);
    setDrivers(home.drivers);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(
    () => sortTransportVehicles(searchTransportVehicles(rows, quick), sortKey, sortDir),
    [rows, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / TRANSPORT_VEHICLE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * TRANSPORT_VEHICLE_PAGE_SIZE, page * TRANSPORT_VEHICLE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: TransportVehicleSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: TransportVehicleSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setPlate("");
    setModel("");
    setYearMade("");
    setDriverId("");
    setDriverLicense("");
    setNote("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!plate.trim() || !model.trim() || !driverId) {
      setError("Vehicle number, model, and driver are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        plate: plate.trim(),
        model: model.trim(),
        yearMade: yearMade.trim() ? Number(yearMade) : null,
        driverId,
        driverLicense: driverLicense.trim(),
        note: note.trim(),
      });
      if (editing) await api(`/transport/vehicles/${editing.id}`, { method: "PATCH", body });
      else await api("/transport/vehicles", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the vehicle.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: TransportVehicleRow) {
    setEditing(row);
    setPlate(row.plate);
    setModel(row.model);
    setYearMade(row.yearMade ? String(row.yearMade) : "");
    setDriverId(row.driverId ?? "");
    setDriverLicense(row.driverLicense ?? "");
    setNote(row.note ?? "");
    setMenuId(null);
  }

  async function remove(row: TransportVehicleRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/transport/vehicles/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the vehicle.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page bc-page tr-page tv-page">
      <div className="aq-top">
        <h1>Vehicle</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Transport</span>
          <span>|</span>
          <strong>Vehicle</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Vehicle" : "Add Vehicle"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Vehicle Number <i>*</i>
            </span>
            <input value={plate} onChange={(event) => setPlate(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Vehicle Model <i>*</i>
            </span>
            <input value={model} onChange={(event) => setModel(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>Year Made</span>
            <input
              type="number"
              min={1950}
              max={2100}
              value={yearMade}
              onChange={(event) => setYearMade(event.target.value)}
            />
          </label>
          <label className="sa-field">
            <span>
              Driver <i>*</i>
            </span>
            <select value={driverId} onChange={(event) => setDriverId(event.target.value)} required>
              <option value="">Select Driver *</option>
              {drivers.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Driver License</span>
            <input value={driverLicense} onChange={(event) => setDriverLicense(event.target.value)} />
          </label>
          <label className="sa-field">
            <span>Note</span>
            <textarea rows={4} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Vehicle" : "Save Vehicle"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Vehicle List</h2>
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
              <button type="button" title="Copy" onClick={() => exportTransportVehicles(filtered, "copy", "vehicles")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportTransportVehicles(filtered, "excel", "vehicles")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportTransportVehicles(filtered, "csv", "vehicles")}>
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
                  <th>{sortHead("plate", "Vehicle No")}</th>
                  <th>{sortHead("model", "Model No")}</th>
                  <th>{sortHead("year", "Year Made")}</th>
                  <th>{sortHead("driver", "Driver Name")}</th>
                  <th>{sortHead("license", "Driver License")}</th>
                  <th>{sortHead("phone", "Phone")}</th>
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
                    <td colSpan={7}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.plate}</td>
                      <td>{row.model}</td>
                      <td>{dash(row.yearMade)}</td>
                      <td>{dash(row.driverName)}</td>
                      <td>{dash(row.driverLicense)}</td>
                      <td>{dash(row.phone)}</td>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * TRANSPORT_VEHICLE_PAGE_SIZE + 1} to{" "}
              {Math.min(page * TRANSPORT_VEHICLE_PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
