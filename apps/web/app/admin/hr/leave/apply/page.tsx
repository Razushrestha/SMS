"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import {
  exportLeaves,
  formatLeaveDate,
  LEAVE_PAGE_SIZE,
  leaveStatusLabel,
  searchLeaves,
  sortLeaves,
  type LeaveBalance,
  type LeaveRow,
  type LeaveSort,
  type LeaveType,
} from "@/lib/leaves";

const FILE_TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png", "text/plain"];

export default function ApplyLeavePage() {
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [balance, setBalance] = useState<LeaveBalance[]>([]);
  const [rows, setRows] = useState<LeaveRow[]>([]);
  const [applyDate, setApplyDate] = useState(today());
  const [typeId, setTypeId] = useState("");
  const [fromDate, setFromDate] = useState(today());
  const [toDate, setToDate] = useState(today());
  const [reason, setReason] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileData, setFileData] = useState("");
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<LeaveSort>("applyDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [typeRows, balanceRows, leaveRows] = await Promise.all([
      api<LeaveType[]>("/hr/leave-types"),
      api<LeaveBalance[]>("/hr/leave-balance"),
      api<LeaveRow[]>("/hr/leaves"),
    ]);
    setTypes(typeRows);
    setBalance(balanceRows);
    setRows(leaveRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => sortLeaves(searchLeaves(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / LEAVE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LEAVE_PAGE_SIZE, page * LEAVE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: LeaveSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: LeaveSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  async function onFile(file: File | undefined) {
    if (!file) {
      setFileName("");
      setFileData("");
      return;
    }
    if (!FILE_TYPES.includes(file.type) && !/\.(pdf|doc|docx|jpe?g|png|txt)$/i.test(file.name)) {
      setError("PDF, DOC, DOCX, JPG, JPEG, PNG, TXT are allowed for upload.");
      return;
    }
    if (file.size > 200 * 1024) {
      setError("File must be 200 KB or smaller.");
      return;
    }
    const data = await file.arrayBuffer();
    const bytes = new Uint8Array(data);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    setFileName(file.name);
    setFileData(`data:${file.type || "application/octet-stream"};base64,${btoa(binary)}`);
    setError("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!typeId) {
      setError("Leave type is required.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    try {
      await api("/hr/leaves", {
        method: "POST",
        body: JSON.stringify({ applyDate, typeId, fromDate, toDate, reason, fileName, fileData }),
      });
      setReason("");
      setFileName("");
      setFileData("");
      setNote("Leave application saved.");
      await load();
      setPage(1);
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply leave.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: LeaveRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/hr/leaves/${row.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the leave.");
    }
  }

  return (
    <section className="ms-page att-page satt-page alv-page">
      <div className="aq-top print:hidden">
        <h1>Apply Leave</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Leave</span>
          <span>|</span>
          <strong>Apply Leave</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <div className="sa-card alv-remain print:hidden">
        <div className="sa-toolbar">
          <h2>My Remaining Leaves</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Remaining Days</th>
                <th>Extra Taken</th>
                <th>Leave Taken</th>
                <th>Leave Days</th>
              </tr>
            </thead>
            <tbody>
              {balance.length === 0 ? (
                <tr>
                  <td colSpan={5} className="alv-empty-remain" />
                </tr>
              ) : (
                balance.map((row) => (
                  <tr key={row.typeId}>
                    <td>{row.type}</td>
                    <td>{row.remainingDays}</td>
                    <td>{row.extraTaken}</td>
                    <td>{row.leaveTaken}</td>
                    <td>{row.leaveDays}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="alv-layout">
        <form className="sa-card alv-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <h2>Add Apply Leave</h2>
          <label className="sa-field">
            <span>
              Apply Date <i>*</i>
            </span>
            <input type="date" value={applyDate} onChange={(event) => setApplyDate(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span className="sr-only">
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
              Leave From <i>*</i>
            </span>
            <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Leave To <i>*</i>
            </span>
            <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>Reason</span>
            <textarea className="vb-textarea" value={reason} onChange={(event) => setReason(event.target.value)} rows={4} />
          </label>
          <label className="sa-field">
            <span className="sr-only">File</span>
            <span className="vb-file">
              <span>{fileName || "File"}</span>
              <label className="vb-browse">
                Browse
                <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt" onChange={(event) => void onFile(event.target.files?.[0])} />
              </label>
            </span>
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Apply Leave"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list sm-list ms-list alv-list">
          <div className="sm-list-head print:hidden">
            <h2>Leave List</h2>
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
              <button type="button" title="Copy" onClick={() => exportLeaves(filtered, "copy", "leave-list")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportLeaves(filtered, "excel", "leave-list")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportLeaves(filtered, "csv", "leave-list")}>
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
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>{sortHead("type", "Type")}</th>
                  <th>{sortHead("fromDate", "From")}</th>
                  <th>{sortHead("toDate", "To")}</th>
                  <th>{sortHead("applyDate", "Apply Date")}</th>
                  <th>{sortHead("status", "Status")}</th>
                  <th>{sortHead("action", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.type}</td>
                      <td>{formatLeaveDate(row.fromDate)}</td>
                      <td>{formatLeaveDate(row.toDate)}</td>
                      <td>{formatLeaveDate(row.applyDate)}</td>
                      <td>{leaveStatusLabel(row.status)}</td>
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
                                  setMenuId(null);
                                  window.alert(row.reason || "No reason.");
                                }}
                              >
                                View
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
