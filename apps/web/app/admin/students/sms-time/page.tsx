"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { materialCsv } from "@/lib/study-materials";

type Row = { id: string; sendTime: string; status: string };
type SortKey = "sendTime" | "status";

const PAGE_SIZE = 10;
const CRON_JOB = "Enable a sending time on this page. That time is stored as the school SMS clock.";
const CRON_EXAMPLE = "Daily student SMS uses the enabled clock from SMS Sending Time. Keep the NEPATRONIX API running so the clock is applied.";

function statusLabel(value: string) {
  if (value === "enable") return "Enable";
  if (value === "disable") return "Disable";
  return "Pending";
}

function pageList(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set([1, total, current, current - 1, current + 1].filter((page) => page >= 1 && page <= total));
  return [...pages].sort((a, b) => a - b);
}

export default function SmsSendingTimePage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [sendTime, setSendTime] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("sendTime");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [cronOpen, setCronOpen] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<Row[]>("/sms-sending-times"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) => `${row.sendTime} ${statusLabel(row.status)}`.toLowerCase().includes(needle))
      : rows.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      if (sortKey === "status") return statusLabel(a.status).localeCompare(statusLabel(b.status)) * dir;
      return a.sendTime.localeCompare(b.sendTime) * dir;
    });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function resetForm() {
    setEditing(null);
    setSendTime("");
    setStatus("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!sendTime) {
      setError("Start time is required.");
      return;
    }
    if (!status) {
      setError("Status is required.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    try {
      const body = JSON.stringify({ sendTime, status });
      if (editing) await api(`/sms-sending-times/${editing.id}`, { method: "PATCH", body });
      else await api("/sms-sending-times", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
      setPage(1);
      setNote(editing ? "Time setup updated." : "Time setup saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the time setup.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Row) {
    setEditing(row);
    setSendTime(row.sendTime);
    setStatus(row.status);
    setMenuId(null);
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.sendTime}?`)) return;
    setError("");
    setNote("");
    try {
      await api(`/sms-sending-times/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the time setup.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["Time", "Status"], ...filtered.map((row) => [row.sendTime, statusLabel(row.status)])],
      format,
      "sms-sending-times",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page ct-page scat-page sst-page">
      <div className="aq-top print:hidden">
        <h1>SMS Sending Time</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>SMS Sending Time</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <div className="sst-tools print:hidden">
        <button className="sst-cron" type="button" onClick={() => setCronOpen(true)}>
          Cron Command
        </button>
      </div>

      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card scat-form">
            <h2>{editing ? "Edit Time Setup" : "Add Time Setup"}</h2>
            <label className="sa-field">
              <span>Start Time *</span>
              <input type="time" value={sendTime} onChange={(event) => setSendTime(event.target.value)} required />
            </label>
            <label className="sa-field">
              <span>Status *</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)} required>
                <option value="">Status *</option>
                <option value="pending">Pending</option>
                <option value="enable">Enable</option>
                <option value="disable">Disable</option>
              </select>
            </label>
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Time Setup" : "Save Time Setup"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list ct-list">
          <div className="sm-list-head print:hidden">
            <h2>Time Setup List</h2>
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
              <button type="button" title="Copy" onClick={() => exportRows("copy")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportRows("excel")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportRows("csv")}>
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
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("sendTime")}>
                      <i className={`fa-solid fa-sort-${sortKey === "sendTime" && sortDir === "asc" ? "up" : "down"}`} /> Time
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("status")}>
                      <i className={`fa-solid fa-sort-${sortKey === "status" && sortDir === "asc" ? "up" : "down"}`} /> Status
                    </button>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Action
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={3}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.sendTime}</td>
                      <td>{statusLabel(row.status)}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button type="button" onClick={() => editItem(row)}>
                                Edit
                              </button>
                              <button type="button" onClick={() => void deleteItem(row)}>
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
            {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
          </div>
          <div className="aq-pager print:hidden">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
              entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {filtered.length === 0
                ? null
                : pageList(page, pages).map((item) => (
                    <button key={item} className={item === page ? "is-current" : undefined} type="button" onClick={() => setPage(item)}>
                      {item}
                    </button>
                  ))}
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
      </div>

      {cronOpen ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="sst-cron-title" onClick={() => setCronOpen(false)}>
          <div className="aq-modal sst-modal" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="sst-cron-title">Cron Jobs Command</h2>
              <button type="button" aria-label="Close" onClick={() => setCronOpen(false)}>
                ×
              </button>
            </header>
            <div className="sst-modal-body">
              <p className="sst-command">{CRON_JOB}</p>
              <p>
                <span>Example:</span> {CRON_EXAMPLE}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
