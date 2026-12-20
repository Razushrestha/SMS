"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  exportLeaveDefines,
  LEAVE_PAGE_SIZE,
  leaveDefineRoleLabel,
  leaveDefineRoles,
  searchLeaveDefines,
  sortLeaveDefines,
  type LeaveDefineRow,
  type LeaveDefineSort,
  type LeaveType,
} from "@/lib/leaves";

export default function LeaveDefinePage() {
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [rows, setRows] = useState<LeaveDefineRow[]>([]);
  const [staffRole, setStaffRole] = useState("");
  const [typeId, setTypeId] = useState("");
  const [days, setDays] = useState("");
  const [editing, setEditing] = useState<LeaveDefineRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<LeaveDefineSort>("leaveType");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [typeRows, defineRows] = await Promise.all([api<LeaveType[]>("/hr/leave-types"), api<LeaveDefineRow[]>("/hr/leave-defines")]);
    setTypes(typeRows);
    setRows(defineRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => sortLeaveDefines(searchLeaveDefines(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / LEAVE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LEAVE_PAGE_SIZE, page * LEAVE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: LeaveDefineSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: LeaveDefineSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setStaffRole("");
    setTypeId("");
    setDays("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ staffRole, typeId, days: Number(days) });
      if (editing) await api(`/hr/leave-defines/${editing.id}`, { method: "PATCH", body });
      else await api("/hr/leave-defines", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save leave define.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: LeaveDefineRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/hr/leave-defines/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete leave define.");
    }
  }

  return (
    <section className="ms-page att-page satt-page alv-page ldf-page">
      <div className="aq-top print:hidden">
        <h1>Leave Define</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Leave</span>
          <span>|</span>
          <strong>Leave Define</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}

      <div className="alv-layout">
        <form className="sa-card alv-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit leave Define" : "Add leave Define"}</h2>
          <label className="sa-field">
            <span>
              Role <i>*</i>
            </span>
            <select value={staffRole} onChange={(event) => setStaffRole(event.target.value)} required>
              <option value="">Select Role *</option>
              {leaveDefineRoles.map((row) => (
                <option key={row.value} value={row.value}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Leave Type <i>*</i>
            </span>
            <select value={typeId} onChange={(event) => setTypeId(event.target.value)} required>
              <option value="">Leave Type *</option>
              {types.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Days <i>*</i>
            </span>
            <input type="number" min={0} step={1} value={days} onChange={(event) => setDays(event.target.value)} required />
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list sm-list ms-list alv-list alr-list">
          <div className="sm-list-head print:hidden">
            <h2>Leave Define List</h2>
            <label className="aq-quick">
              <i className="fa-solid fa-magnifying-glass" />
              <input
                value={quick}
                onChange={(event) => {
                  setQuick(event.target.value);
                  setPage(1);
                }}
                placeholder="QUICK SEARCH"
              />
            </label>
            <div className="vb-exports">
              <button type="button" title="Copy" onClick={() => exportLeaveDefines(filtered, "copy", "leave-defines")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportLeaveDefines(filtered, "excel", "leave-defines")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportLeaveDefines(filtered, "csv", "leave-defines")}>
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
                  <th>{sortHead("user", "User")}</th>
                  <th>{sortHead("role", "Role")}</th>
                  <th>{sortHead("leaveType", "Leave Type")}</th>
                  <th>{sortHead("days", "Days")}</th>
                  <th>{sortHead("action", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>All</td>
                      <td>{leaveDefineRoleLabel(row.staffRole)}</td>
                      <td>{row.leaveType}</td>
                      <td>{row.days}</td>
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
                                  setStaffRole(row.staffRole);
                                  setTypeId(row.typeId);
                                  setDays(String(row.days));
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
