"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  exportLeaves,
  formatLeaveDate,
  LEAVE_PAGE_SIZE,
  leaveStatusLabel,
  searchLeaves,
  sortLeaves,
  type LeaveRow,
  type LeaveSort,
} from "@/lib/leaves";

export function LeaveRequestList({
  title,
  exportName,
  status,
}: {
  title: string;
  exportName: string;
  status?: "pending" | "approved" | "rejected";
}) {
  const [rows, setRows] = useState<LeaveRow[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<LeaveSort>("applyDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    const query = new URLSearchParams({ scope: "all" });
    if (status) query.set("status", status);
    setRows(await api<LeaveRow[]>(`/hr/leaves?${query.toString()}`));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [status]);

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

  async function setStatus(row: LeaveRow, next: "approved" | "rejected") {
    setMenuId(null);
    setError("");
    setNote("");
    try {
      await api(`/hr/leaves/${row.id}`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      setRows((current) =>
        status
          ? current.filter((item) => item.id !== row.id)
          : current.map((item) => (item.id === row.id ? { ...item, status: next } : item)),
      );
      setNote(next === "approved" ? "Leave approved." : "Leave rejected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the leave.");
    }
  }

  async function remove(row: LeaveRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/hr/leaves/${row.id}?scope=all`, { method: "DELETE" });
      setRows((current) => current.filter((item) => item.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the leave.");
    }
  }

  return (
    <section className="ms-page att-page satt-page alv-page alr-page">
      <div className="aq-top print:hidden">
        <h1>{title}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Leave</span>
          <span>|</span>
          <strong>{title}</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <div className="vb-list aq-card sec-list sm-list ms-list alv-list alr-list">
        <div className="sm-list-head print:hidden">
          <h2>{title}</h2>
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
            <button type="button" title="Copy" onClick={() => exportLeaves(filtered, "copy", exportName)}>
              <i className="fa-light fa-copy" />
            </button>
            <button type="button" title="Excel" onClick={() => exportLeaves(filtered, "excel", exportName)}>
              <i className="fa-light fa-file-excel" />
            </button>
            <button type="button" title="CSV" onClick={() => exportLeaves(filtered, "csv", exportName)}>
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
                <th>{sortHead("si", "SI")}</th>
                <th>{sortHead("name", "Name")}</th>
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
                  <td colSpan={8}>No Data Available In Table</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{(page - 1) * LEAVE_PAGE_SIZE + index + 1}</td>
                    <td>{row.name}</td>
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
                            {row.status === "pending" ? (
                              <>
                                <button type="button" onClick={() => void setStatus(row, "approved")}>
                                  Approve
                                </button>
                                <button type="button" onClick={() => void setStatus(row, "rejected")}>
                                  Reject
                                </button>
                              </>
                            ) : null}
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
    </section>
  );
}
