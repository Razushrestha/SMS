"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Field, control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { FEES_PAGE_SIZE as PAGE_SIZE, defaultDueDate, feesMoney, labelInvoiceStatus, thisFeeMonth } from "@/lib/fees";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Bank = { id: string; name: string; branchAddress: string; accountNumber: string; instructions: string; logoData: string };
type ClassRow = { id: string; name: string };
type Family = { id: string; name: string };
type StudentHit = { id: string; name: string; registrationNo: string; className: string };
type Mode = "student" | "class" | "family";
type Invoice = {
  id: string;
  receiptNo: string;
  name: string;
  className: string;
  month: string;
  issuedOn: string;
  amount: string;
  waiver: string;
  fine: string;
  paid: string;
  balance: string;
  deposited: string;
  owing: string;
  status: string;
};

type SortKey = "sl" | "student" | "amount" | "waiver" | "fine" | "paid" | "balance" | "status" | "date";

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function FeesInvoicePage() {
  const [rows, setRows] = useState<Invoice[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("student");
  const [studentQuery, setStudentQuery] = useState("");
  const [studentHits, setStudentHits] = useState<StudentHit[]>([]);
  const [pickedStudent, setPickedStudent] = useState<StudentHit | null>(null);
  const [collecting, setCollecting] = useState<Invoice | null>(null);
  const [collectPaid, setCollectPaid] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [invoices, bankRows, classRows, familyRows] = await Promise.all([
      api<Invoice[]>("/fees/invoices"),
      api<Bank[]>("/fees/banks"),
      api<ClassRow[]>("/classes"),
      api<Family[]>("/families"),
    ]);
    setRows(invoices);
    setBanks(bankRows);
    setClasses(classRows);
    setFamilies(familyRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!open || mode !== "student" || pickedStudent) return;
    const text = studentQuery.trim();
    if (!text) {
      setStudentHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      api<StudentHit[]>(`/students/lookup?q=${encodeURIComponent(text)}`)
        .then((hits) => {
          const needle = text.toLowerCase();
          setStudentHits(
            hits.filter((row) => row.name.toLowerCase().startsWith(needle) || row.registrationNo.toLowerCase().startsWith(needle)),
          );
        })
        .catch(() => setStudentHits([]));
    }, 150);
    return () => window.clearTimeout(handle);
  }, [studentQuery, pickedStudent, mode, open]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) => `${row.name} ${row.receiptNo} ${row.className} ${row.status} ${row.month}`.toLowerCase().includes(needle))
      : rows.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      if (sortKey === "student") return a.name.localeCompare(b.name) * dir;
      if (sortKey === "amount") return (Number(a.amount) - Number(b.amount)) * dir;
      if (sortKey === "waiver") return (Number(a.waiver) - Number(b.waiver)) * dir;
      if (sortKey === "fine") return (Number(a.fine) - Number(b.fine)) * dir;
      if (sortKey === "paid") return (Number(a.paid) - Number(b.paid)) * dir;
      if (sortKey === "balance") return (Number(a.balance) - Number(b.balance)) * dir;
      if (sortKey === "status") return a.status.localeCompare(b.status) * dir;
      if (sortKey === "sl") return a.receiptNo.localeCompare(b.receiptNo) * dir;
      return (a.issuedOn || a.month).localeCompare(b.issuedOn || b.month) * dir;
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
      setSortDir(key === "date" ? "desc" : "asc");
    }
  }

  function startAdd() {
    setOpen(true);
    setError("");
    setNote("");
    setMode("student");
    setStudentQuery("");
    setPickedStudent(null);
    setStudentHits([]);
    setMenuId(null);
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    try {
      const slip = await api("/fees/invoices", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())) });
      await load();
      setOpen(false);
      setNote("Invoice created.");
      void slip;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the invoice.");
    } finally {
      setBusy(false);
    }
  }

  async function generateMany(event: FormEvent<HTMLFormElement>, path: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    try {
      const batch = await api<{ created: unknown[]; skipped: Array<{ registrationNo: string; name: string }> }>(path, {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())),
      });
      await load();
      setOpen(false);
      const skipped = batch.skipped.length ? ` Skipped ${batch.skipped.map((row) => `${row.registrationNo} ${row.name}`).join(", ")}.` : "";
      setNote(`${batch.created.length} invoice${batch.created.length === 1 ? "" : "s"} created.${skipped}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the invoices.");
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
      await api("/fees/scan", {
        method: "POST",
        body: JSON.stringify({ code: collecting.receiptNo, deposit: collectPaid, date: today() }),
      });
      await load();
      setCollecting(null);
      setCollectPaid("");
      setNote("Payment collected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not collect the fee.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelItem(row: Invoice) {
    if (!confirm(`Cancel invoice ${row.receiptNo} for ${row.name}?`)) return;
    setError("");
    try {
      await api(`/fees/invoices/${row.id}/cancel`, { method: "POST" });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the invoice.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Student", "Amount", "Waiver", "Fine", "Paid", "Balance", "Status", "Date"],
        ...filtered.map((row, index) => [
          String(index + 1),
          row.name,
          feesMoney(row.amount),
          feesMoney(row.waiver),
          feesMoney(row.fine),
          feesMoney(row.paid),
          feesMoney(row.balance),
          labelInvoiceStatus(row.status),
          materialPrettyDate(row.issuedOn),
        ]),
      ],
      format,
      "fees-invoice",
    );
  }

  const tabs: Array<{ id: Mode; label: string }> = [
    { id: "student", label: "Student Wise" },
    { id: "class", label: "Class Wise" },
    { id: "family", label: "Family Wise" },
  ];

  return (
    <section className="vb-page sec-page uc-page ls-page clist-page fi-page finv-page">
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
      {note && !open ? <p className="esk-login-error print:hidden" style={{ color: "var(--esk-purple)" }}>{note}</p> : null}

      <div className="vb-list aq-card sec-list sm-list clist-list os-card fi-card">
        <div className="sm-list-head print:hidden">
          <button className="clist-add" type="button" onClick={startAdd}>
            <i className="fa-solid fa-plus" /> ADD
          </button>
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
        <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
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
                      {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
                    </button>
                  </th>
                ))}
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
                  <td colSpan={10}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td>{row.name}</td>
                    <td>{feesMoney(row.amount)}</td>
                    <td>{feesMoney(row.waiver)}</td>
                    <td>{feesMoney(row.fine)}</td>
                    <td>{feesMoney(row.paid)}</td>
                    <td>{feesMoney(row.balance)}</td>
                    <td>
                      <span className={`el-status is-${row.status}`}>{labelInvoiceStatus(row.status)}</span>
                    </td>
                    <td>{materialPrettyDate(row.issuedOn)}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button type="button" onClick={() => setMenuId(null)}>
                                {row.receiptNo}
                              </button>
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
                              {row.status === "unpaid" ? (
                                <button type="button" onClick={() => void cancelItem(row)}>
                                  Cancel
                                </button>
                              ) : null}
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

      {open ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="invoice-add-title">
          <div className="aq-modal sc-modal">
            <header>
              <h2 id="invoice-add-title">Add Invoice</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {error ? <p className="esk-login-error">{error}</p> : null}
              {banks.length === 0 ? (
                <p className="esk-login-error">Add a bank account under Fees before creating an invoice.</p>
              ) : (
                <>
                  <div className="esk-fee-tabs" role="tablist">
                    {tabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`esk-fee-tab ${mode === tab.id ? "active" : ""}`}
                        onClick={() => {
                          setMode(tab.id);
                          setError("");
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  {mode === "student" ? (
                    <form onSubmit={(event) => void generate(event)}>
                      <label className="vb-label">Search Student *</label>
                      <div className="esk-fee-search">
                        <input type="hidden" name="registration" value={pickedStudent?.registrationNo ?? studentQuery} />
                        <input
                          className={control}
                          autoComplete="off"
                          placeholder="Type student name or registration number"
                          value={pickedStudent ? pickedStudent.name : studentQuery}
                          onChange={(event) => {
                            setPickedStudent(null);
                            setStudentQuery(event.target.value);
                          }}
                          required
                        />
                        {studentHits.length && !pickedStudent ? (
                          <div className="rc-hits" role="listbox">
                            {studentHits.map((hit) => (
                              <button
                                key={hit.id}
                                type="button"
                                onClick={() => {
                                  setPickedStudent(hit);
                                  setStudentQuery(hit.registrationNo);
                                  setStudentHits([]);
                                }}
                              >
                                {hit.name} · {hit.registrationNo} · {hit.className}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="aq-grid-2" style={{ marginTop: 12 }}>
                        <Field label="Fee Month *">
                          <input className={control} name="month" type="month" defaultValue={thisFeeMonth()} required />
                        </Field>
                        <Field label="Due Date *">
                          <input className={control} name="dueDate" type="date" defaultValue={defaultDueDate()} required />
                        </Field>
                        <Field label="Late Fine">
                          <input className={control} name="lateFine" type="number" min="0" step="0.01" defaultValue="0" />
                        </Field>
                        <Field label="Bank *">
                          <select className={control} name="bankId" required defaultValue={banks[0]?.id}>
                            {banks.map((bank) => (
                              <option key={bank.id} value={bank.id}>
                                {bank.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </div>
                      <footer>
                        <button className="aq-cancel" type="button" onClick={() => setOpen(false)}>
                          Cancel
                        </button>
                        <button className="esk-btn-primary" type="submit" disabled={busy}>
                          {busy ? "Saving…" : "Generate"}
                        </button>
                      </footer>
                    </form>
                  ) : null}
                  {mode === "class" ? (
                    <form onSubmit={(event) => void generateMany(event, "/fees/invoices/class")}>
                      <Field label="Class *">
                        <select className={control} name="classId" required defaultValue={classes[0]?.id}>
                          {classes.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <div className="aq-grid-2" style={{ marginTop: 12 }}>
                        <Field label="Fee Month *">
                          <input className={control} name="month" type="month" defaultValue={thisFeeMonth()} required />
                        </Field>
                        <Field label="Due Date *">
                          <input className={control} name="dueDate" type="date" defaultValue={defaultDueDate()} required />
                        </Field>
                        <Field label="Late Fine">
                          <input className={control} name="lateFine" type="number" min="0" step="0.01" defaultValue="0" />
                        </Field>
                        <Field label="Bank *">
                          <select className={control} name="bankId" required defaultValue={banks[0]?.id}>
                            {banks.map((bank) => (
                              <option key={bank.id} value={bank.id}>
                                {bank.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </div>
                      <footer>
                        <button className="aq-cancel" type="button" onClick={() => setOpen(false)}>
                          Cancel
                        </button>
                        <button className="esk-btn-primary" type="submit" disabled={busy}>
                          {busy ? "Saving…" : "Generate"}
                        </button>
                      </footer>
                    </form>
                  ) : null}
                  {mode === "family" ? (
                    families.length === 0 ? (
                      <p>Add a family before generating a family invoice.</p>
                    ) : (
                      <form onSubmit={(event) => void generateMany(event, "/fees/invoices/family")}>
                        <Field label="Family *">
                          <select className={control} name="familyId" required defaultValue={families[0]?.id}>
                            {families.map((family) => (
                              <option key={family.id} value={family.id}>
                                {family.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <div className="aq-grid-2" style={{ marginTop: 12 }}>
                          <Field label="Fee Month *">
                            <input className={control} name="month" type="month" defaultValue={thisFeeMonth()} required />
                          </Field>
                          <Field label="Due Date *">
                            <input className={control} name="dueDate" type="date" defaultValue={defaultDueDate()} required />
                          </Field>
                          <Field label="Late Fine">
                            <input className={control} name="lateFine" type="number" min="0" step="0.01" defaultValue="0" />
                          </Field>
                          <Field label="Bank *">
                            <select className={control} name="bankId" required defaultValue={banks[0]?.id}>
                              {banks.map((bank) => (
                                <option key={bank.id} value={bank.id}>
                                  {bank.name}
                                </option>
                              ))}
                            </select>
                          </Field>
                        </div>
                        <footer>
                          <button className="aq-cancel" type="button" onClick={() => setOpen(false)}>
                            Cancel
                          </button>
                          <button className="esk-btn-primary" type="submit" disabled={busy}>
                            {busy ? "Saving…" : "Generate"}
                          </button>
                        </footer>
                      </form>
                    )
                  ) : null}
                </>
              )}
            </div>
          </div>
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
                {collecting.name} · {collecting.receiptNo} · Balance {feesMoney(collecting.balance)}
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
