"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  DORMITORY_TYPE_PAGE_SIZE,
  exportDormitoryTypes,
  searchDormitoryTypes,
  sortDormitoryTypes,
  type DormitoryTypeRow,
  type DormitoryTypeSort,
} from "@/lib/dormitory";

export default function RoomTypePage() {
  const [rows, setRows] = useState<DormitoryTypeRow[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<DormitoryTypeRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<DormitoryTypeSort>("sl");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<DormitoryTypeRow[]>("/dormitory/types"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const found = searchDormitoryTypes(rows, quick);
    if (sortKey === "sl") return sortDir === "asc" ? found : [...found].reverse();
    return sortDormitoryTypes(found, sortKey, sortDir);
  }, [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / DORMITORY_TYPE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * DORMITORY_TYPE_PAGE_SIZE, page * DORMITORY_TYPE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: DormitoryTypeSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: DormitoryTypeSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setName("");
    setDescription("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Room type is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: name.trim(), description: description.trim() });
      if (editing) await api(`/dormitory/types/${editing.id}`, { method: "PATCH", body });
      else await api("/dormitory/types", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the room type.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: DormitoryTypeRow) {
    setEditing(row);
    setName(row.name);
    setDescription(row.description ?? "");
    setMenuId(null);
  }

  async function remove(row: DormitoryTypeRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/dormitory/types/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the room type.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page bc-page tr-page dr-page dl-page dt-page">
      <div className="aq-top">
        <h1>Room Type</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Dormitory</span>
          <span>|</span>
          <strong>Room Type</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Room Type" : "Add Room Type"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Room Type <i>*</i>
            </span>
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>Description</span>
            <textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Room Type"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Room Type List</h2>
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
              <button type="button" title="Copy" onClick={() => exportDormitoryTypes(filtered, "copy", "room-types")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportDormitoryTypes(filtered, "excel", "room-types")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportDormitoryTypes(filtered, "csv", "room-types")}>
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
                  <th>{sortHead("name", "Room Type")}</th>
                  <th>{sortHead("description", "Description")}</th>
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
                    <td colSpan={4}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * DORMITORY_TYPE_PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.description || "-"}</td>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * DORMITORY_TYPE_PAGE_SIZE + 1} to{" "}
              {Math.min(page * DORMITORY_TYPE_PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
