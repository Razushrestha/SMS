"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Student = { id: string; name: string; status?: string };
type Course = { id: string; title: string; price: string; isFree?: boolean };
type Invoice = {
  id: string;
  studentId: string;
  studentName: string;
  courseId: string | null;
  courseTitle: string | null;
  amount: string;
  waiver: string;
  fine: string;
  paid: string;
  balance: string;
  status: string;
  invoiceDate: string;
};

type SortKey = "sl" | "student" | "amount" | "waiver" | "fine" | "paid" | "balance" | "status" | "date";

const PAGE_SIZE = 10;
const emptyForm = {
  studentId: "",
  courseId: "",
  amount: "0",
  waiver: "0",
  fine: "0",
  paid: "0",
  invoiceDate: new Date().toISOString().slice(0, 10),
};

function money(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return amount.toLocaleString("en-US", { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

function labelStatus(value: string) {
  if (value === "paid") return "Paid";
  if (value === "partial") return "Partial";
  if (value === "cancelled") return "Cancelled";
  return "Unpaid";
}

export default function LmsFeesInvoicePage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [rows, setRows] = useState<Invoice[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [collecting, setCollecting] = useState<Invoice | null>(null);
  const [collectPaid, setCollectPaid] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [studentRows, courseRows, invoiceRows] = await Promise.all([
      api<Student[]>("/students"),
      api<Course[]>("/learning/courses"),
      api<Invoice[]>("/learning/fee-invoices"),
    ]);
    setStudents(studentRows.filter((row) => row.status !== "inactive"));
    setCourses(courseRows);
    setRows(invoiceRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (!needle) return true;
        return `${row.studentName} ${row.courseTitle ?? ""} ${row.status} ${row.amount}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (sortKey === "student") return a.studentName.localeCompare(b.studentName) * dir;
        if (sortKey === "amount") return (Number(a.amount) - Number(b.amount)) * dir;
        if (sortKey === "waiver") return (Number(a.waiver) - Number(b.waiver)) * dir;
        if (sortKey === "fine") return (Number(a.fine) - Number(b.fine)) * dir;
        if (sortKey === "paid") return (Number(a.paid) - Number(b.paid)) * dir;
        if (sortKey === "balance") return (Number(a.balance) - Number(b.balance)) * dir;
        if (sortKey === "status") return a.status.localeCompare(b.status) * dir;
        if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
        return a.invoiceDate.localeCompare(b.invoiceDate) * dir;
      });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "date" ? "desc" : "asc");
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify(form);
      if (editing) await api(`/learning/fee-invoices/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/fee-invoices", { method: "POST", body });
      await load();
      setOpen(false);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the invoice.");
    } finally {
      setBusy(false);
    }
  }

  async function onCollect(event: FormEvent) {
    event.preventDefault();
    if (!collecting) return;
    setBusy(true);
    setError("");
    try {
      await api(`/learning/fee-invoices/${collecting.id}/collect`, { method: "PATCH", body: JSON.stringify({ paid: collectPaid }) });
      await load();
      setCollecting(null);
      setCollectPaid("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not collect the fee.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(row: Invoice) {
    if (!confirm(`Delete invoice for ${row.studentName}?`)) return;
    setError("");
    try {
      await api(`/learning/fee-invoices/${row.id}`, { method: "DELETE" });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the invoice.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Student", "Amount", "Waiver", "Fine", "Paid", "Balance", "Status", "Date"],
        ...filtered.map((row, index) => [
          String(index + 1),
          row.studentName,
          money(row.amount),
          money(row.waiver),
          money(row.fine),
          money(row.paid),
          money(row.balance),
          labelStatus(row.status),
          materialPrettyDate(row.invoiceDate),
        ]),
      ],
      format,
      "lms-fees-invoice",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page clist-page fi-page">
      <div className="aq-top print:hidden">
        <h1>Fees Invoice</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Fees</span>
          <span>|</span>
          <strong>Fees Invoice</strong>
        </nav>
      </div>
      {error && !open && !collecting ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <div className="vb-list aq-card sec-list sm-list clist-list os-card fi-card">
        <div className="sm-list-head print:hidden">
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
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                {(
                  [
                    ["sl", "SL"],
                    ["student", "Student"],
                    ["amount", "Amount"],
                    ["waiver", "Waiver"],
                    ["fine", "Fine"],
                    ["paid", "Paid"],
                    ["balance", "Balance"],
                    ["status", "Status"],
                    ["date", "Date"],
                  ] as Array<[SortKey, string]>
                ).map(([key, label]) => (
                  <th key={key}>
                    <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
                      <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} /> {label}
                    </button>
                  </th>
                ))}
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
                  <td colSpan={10}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td>{row.studentName}</td>
                    <td>{money(row.amount)}</td>
                    <td>{money(row.waiver)}</td>
                    <td>{money(row.fine)}</td>
                    <td>{money(row.paid)}</td>
                    <td>{money(row.balance)}</td>
                    <td>
                      <span className={`el-status is-${row.status === "paid" ? "approved" : row.status === "unpaid" || row.status === "partial" ? "pending" : "cancelled"}`}>
                        {labelStatus(row.status)}
                      </span>
                    </td>
                    <td>{materialPrettyDate(row.invoiceDate)}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            {row.status === "cancelled" || Number(row.balance) <= 0 ? null : (
                              <button
                                type="button"
                                onClick={() => {
                                  setCollecting(row);
                                  setCollectPaid(row.balance);
                                  setMenuId(null);
                                  setError("");
                                }}
                              >
                                Collect
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(row);
                                setForm({
                                  studentId: row.studentId,
                                  courseId: row.courseId ?? "",
                                  amount: String(Number(row.amount) || 0),
                                  waiver: String(Number(row.waiver) || 0),
                                  fine: String(Number(row.fine) || 0),
                                  paid: String(Number(row.paid) || 0),
                                  invoiceDate: row.invoiceDate.slice(0, 10),
                                });
                                setOpen(true);
                                setMenuId(null);
                              }}
                            >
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
            {filtered.length === 0 ? null : <strong>{Math.min(page, pages)}</strong>}
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </div>

      {open ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="invoice-modal-title">
          <form className="aq-modal sc-modal" onSubmit={(event) => void onSave(event)}>
            <header>
              <h2 id="invoice-modal-title">{editing ? "Edit Invoice" : "Add Invoice"}</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {error ? <p className="esk-login-error">{error}</p> : null}
              <div className="aq-grid-2">
                <label>
                  <span className="vb-label">
                    Student <i>*</i>
                  </span>
                  <select className={control} value={form.studentId} onChange={(event) => setForm((current) => ({ ...current, studentId: event.target.value }))} required>
                    <option value="">Select Student</option>
                    {students.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">Course</span>
                  <select
                    className={control}
                    value={form.courseId}
                    onChange={(event) => {
                      const course = courses.find((row) => row.id === event.target.value);
                      setForm((current) => ({
                        ...current,
                        courseId: event.target.value,
                        amount: course ? String(Number(course.price) || 0) : current.amount,
                        waiver: course?.isFree ? String(Number(course.price) || 0) : current.waiver,
                      }));
                    }}
                  >
                    <option value="">Select Course</option>
                    {courses.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">Amount</span>
                  <input className={control} value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} />
                </label>
                <label>
                  <span className="vb-label">Waiver</span>
                  <input className={control} value={form.waiver} onChange={(event) => setForm((current) => ({ ...current, waiver: event.target.value }))} />
                </label>
                <label>
                  <span className="vb-label">Fine</span>
                  <input className={control} value={form.fine} onChange={(event) => setForm((current) => ({ ...current, fine: event.target.value }))} />
                </label>
                <label>
                  <span className="vb-label">Paid</span>
                  <input className={control} value={form.paid} onChange={(event) => setForm((current) => ({ ...current, paid: event.target.value }))} />
                </label>
                <label>
                  <span className="vb-label">Date</span>
                  <input className={control} type="date" value={form.invoiceDate} onChange={(event) => setForm((current) => ({ ...current, invoiceDate: event.target.value }))} />
                </label>
              </div>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="esk-btn-primary" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {collecting ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="collect-modal-title">
          <form className="aq-modal sc-modal" onSubmit={(event) => void onCollect(event)}>
            <header>
              <h2 id="collect-modal-title">Collect Fee</h2>
              <button type="button" aria-label="Close" onClick={() => setCollecting(null)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {error ? <p className="esk-login-error">{error}</p> : null}
              <p>
                {collecting.studentName} · Balance {money(collecting.balance)}
              </p>
              <label>
                <span className="vb-label">Paid</span>
                <input className={control} value={collectPaid} onChange={(event) => setCollectPaid(event.target.value)} required />
              </label>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={() => setCollecting(null)}>
                Cancel
              </button>
              <button className="esk-btn-primary" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Collect"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </section>
  );
}
