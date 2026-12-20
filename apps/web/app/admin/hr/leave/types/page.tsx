"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  exportLeaveTypes,
  LEAVE_PAGE_SIZE,
  searchLeaveTypes,
  sortLeaveTypes,
  type LeaveType,
  type LeaveTypeSort,
} from "@/lib/leaves";

export default function LeaveTypePage() {
  const [rows, setRows] = useState<LeaveType[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<LeaveType | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<LeaveTypeSort>("type");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<LeaveType[]>("/hr/leave-types"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => sortLeaveTypes(searchLeaveTypes(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / LEAVE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LEAVE_PAGE_SIZE, page * LEAVE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: LeaveTypeSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: LeaveTypeSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setName("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Type name is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: name.trim() });
      if (editing) await api(`/hr/leave-types/${editing.id}`, { method: "PATCH", body });
      else await api("/hr/leave-types", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the leave type.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: LeaveType) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/hr/leave-types/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the leave type.");
    }
  }

  return (
    <section className="ms-page att-page satt-page alv-page ldf-page lty-page">
      <div className="aq-top print:hidden">
        <h1>Leave Type</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Leave</span>
          <span>|</span>
          <strong>Leave Type</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}

      <div className="alv-layout">
        <form className="sa-card alv-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit leave Type" : "Add leave Type"}</h2>
          <label className="sa-field">
            <span>
              Type Name <i>*</i>
            </span>
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Type"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list sm-list ms-list alv-list alr-list">
          <div className="sm-list-head print:hidden">
            <h2>Leave Type List</h2>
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
              <button type="button" title="Copy" onClick={() => exportLeaveTypes(filtered, "copy", "leave-types")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportLeaveTypes(filtered, "excel", "leave-types")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportLeaveTypes(filtered, "csv", "leave-types")}>
                <i className="fa-light fa-file-csv" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
              </button>
              <button type="button" title="PDF" onClick={() => window.print()}>
                <i className="fa-light fa-file-pdf" />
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
                  <th>{sortHead("type", "Type")}</th>
                  <th>{sortHead("action", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={2}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            SELECT <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(row);
                                  setName(row.name);
                                  setMenuId(null);
                                }}
                              >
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
          <div className="aq-pager print:hidden">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * LEAVE_PAGE_SIZE + 1} to {Math.min(page * LEAVE_PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
              entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {filtered.length === 0 ? null : (
                Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
                  <button className={n === page ? "is-on" : undefined} key={n} type="button" onClick={() => setPage(n)}>
                    {n}
                  </button>
                ))
              )}
              <button type="button" disabled={page >= pages || filtered.length === 0} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
