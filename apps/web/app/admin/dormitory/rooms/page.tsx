"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  DORMITORY_ROOM_PAGE_SIZE,
  exportDormitoryRooms,
  formatBedCost,
  searchDormitoryRooms,
  sortDormitoryRooms,
  type DormitoryOption,
  type DormitoryRoomRow,
  type DormitoryRoomSort,
  type DormitoryTypeOption,
} from "@/lib/dormitory";

export default function DormitoryRoomsPage() {
  const [rows, setRows] = useState<DormitoryRoomRow[]>([]);
  const [dorms, setDorms] = useState<DormitoryOption[]>([]);
  const [types, setTypes] = useState<DormitoryTypeOption[]>([]);
  const [dormitoryId, setDormitoryId] = useState("");
  const [name, setName] = useState("");
  const [typeId, setTypeId] = useState("");
  const [capacity, setCapacity] = useState("");
  const [costPerBed, setCostPerBed] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<DormitoryRoomRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<DormitoryRoomSort>("sl");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [rooms, dormRows, typeRows] = await Promise.all([
      api<DormitoryRoomRow[]>("/dormitory/rooms"),
      api<DormitoryOption[]>("/dormitory"),
      api<DormitoryTypeOption[]>("/dormitory/types"),
    ]);
    setRows(rooms);
    setDorms(dormRows);
    setTypes(typeRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const found = searchDormitoryRooms(rows, quick);
    if (sortKey === "sl") return sortDir === "asc" ? found : [...found].reverse();
    return sortDormitoryRooms(found, sortKey, sortDir);
  }, [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / DORMITORY_ROOM_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * DORMITORY_ROOM_PAGE_SIZE, page * DORMITORY_ROOM_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: DormitoryRoomSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: DormitoryRoomSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setDormitoryId("");
    setName("");
    setTypeId("");
    setCapacity("");
    setCostPerBed("");
    setDescription("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!dormitoryId || !name.trim() || !typeId || !capacity.trim() || !costPerBed.trim()) {
      setError("Dormitory, room number, type, beds, and cost are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        dormitoryId,
        name: name.trim(),
        typeId,
        capacity: Number(capacity),
        costPerBed: Number(costPerBed),
        description: description.trim(),
      });
      if (editing) await api(`/dormitory/rooms/${editing.id}`, { method: "PATCH", body });
      else await api("/dormitory/rooms", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the room.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: DormitoryRoomRow) {
    setEditing(row);
    setDormitoryId(row.dormitoryId);
    setName(row.name);
    setTypeId(row.typeId ?? "");
    setCapacity(String(row.capacity));
    setCostPerBed(formatBedCost(row.costPerBed));
    setDescription(row.description ?? "");
    setMenuId(null);
  }

  async function remove(row: DormitoryRoomRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/dormitory/rooms/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the room.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page bc-page tr-page dr-page">
      <div className="aq-top">
        <h1>Dormitory Rooms</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Dormitory</span>
          <span>|</span>
          <strong>Dormitory Rooms</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Dormitory Rooms" : "Add Dormitory Rooms"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Dormitory <i>*</i>
            </span>
            <select value={dormitoryId} onChange={(event) => setDormitoryId(event.target.value)} required>
              <option value="">Dormitory *</option>
              {dorms.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Room Number <i>*</i>
            </span>
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Type <i>*</i>
            </span>
            <select value={typeId} onChange={(event) => setTypeId(event.target.value)} required>
              <option value="">Room Type *</option>
              {types.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Number of Bed <i>*</i>
            </span>
            <input type="number" min={1} step={1} value={capacity} onChange={(event) => setCapacity(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Cost Per Bed <i>*</i>
            </span>
            <input type="number" min={0} step="0.01" value={costPerBed} onChange={(event) => setCostPerBed(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>Description</span>
            <textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Room"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Dormitory Rooms List</h2>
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
              <button type="button" title="Copy" onClick={() => exportDormitoryRooms(filtered, "copy", "dormitory-rooms")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportDormitoryRooms(filtered, "excel", "dormitory-rooms")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportDormitoryRooms(filtered, "csv", "dormitory-rooms")}>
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
                  <th>{sortHead("sl", "SL")}</th>
                  <th>{sortHead("dormitory", "Dormitory")}</th>
                  <th>{sortHead("room", "Room Number")}</th>
                  <th>{sortHead("type", "Room Type")}</th>
                  <th>{sortHead("beds", "No. Of Bed")}</th>
                  <th>{sortHead("cost", "Cost Per Bed ($)")}</th>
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
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * DORMITORY_ROOM_PAGE_SIZE + index + 1}</td>
                      <td>{row.dormitoryName}</td>
                      <td>{row.name}</td>
                      <td>{row.typeName ?? "-"}</td>
                      <td>{row.capacity}</td>
                      <td>{formatBedCost(row.costPerBed)}</td>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * DORMITORY_ROOM_PAGE_SIZE + 1} to{" "}
              {Math.min(page * DORMITORY_ROOM_PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
