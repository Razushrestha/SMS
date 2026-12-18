"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { DateRangePicker } from "@/components/date-range";
import { SearchSelect } from "@/components/search-select";
import { sectionsForClass, type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { daysAgo, today } from "@/lib/dates";
import { FEES_PAGE_SIZE as PAGE_SIZE, feesMoney, labelBankStatus } from "@/lib/fees";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Row = {
  id: string;
  studentName: string;
  className: string;
  paidOn: string;
  amount: string;
  note: string;
  transactionRef: string;
  fileName: string;
  hasFile: boolean;
  status: string;
};

type Detail = Row & { fileData: string };

type SortKey = "student" | "transaction" | "date" | "amount" | "note" | "file" | "status";

export default function BankPaymentPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(today());
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);

  const sections = useMemo(() => sectionsForClass(classes, classId), [classes, classId]);

  useEffect(() => {
    api<ClassOption[]>("/classes")
      .then(setClasses)
      .catch((err: Error) => setError(err.message));
  }, []);

  async function load(next = { from, to, classId, sectionId, status }) {
    const query = new URLSearchParams({ from: next.from, to: next.to });
    if (next.classId) query.set("classId", next.classId);
    if (next.sectionId) query.set("sectionId", next.sectionId);
    if (next.status) query.set("status", next.status);
    setRows(await api<Row[]>(`/fees/bank-payments?${query}`));
  }

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMenuId(null);
    setPage(1);
    try {
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load bank payments.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const list = rows ?? [];
    const needle = quick.trim().toLowerCase();
    const matched = needle
      ? list.filter((row) => `${row.studentName} ${row.note} ${row.transactionRef} ${row.status}`.toLowerCase().includes(needle))
      : list.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return matched.sort((a, b) => {
      if (sortKey === "amount") return (Number(a.amount) - Number(b.amount)) * dir;
      if (sortKey === "date") return a.paidOn.localeCompare(b.paidOn) * dir;
      if (sortKey === "student") return a.studentName.localeCompare(b.studentName) * dir;
      if (sortKey === "note") return a.note.localeCompare(b.note) * dir;
      if (sortKey === "file") return a.fileName.localeCompare(b.fileName) * dir;
      if (sortKey === "status") return a.status.localeCompare(b.status) * dir;
      return (a.transactionRef || a.id).localeCompare(b.transactionRef || b.id) * dir;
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
      setSortDir(key === "date" || key === "amount" ? "desc" : "asc");
    }
  }

  function sortHead(key: SortKey, label: string) {
    const icon = sortKey !== key ? "fa-sort" : sortDir === "asc" ? "fa-sort-up" : "fa-sort-down";
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid ${icon}`} />
      </button>
    );
  }

  async function openDetail(row: Row) {
    setMenuId(null);
    setDetail(await api<Detail>(`/fees/bank-payments/${row.id}`));
  }

  async function decide(row: Row, next: "approved" | "rejected") {
    setError("");
    try {
      await api(`/fees/bank-payments/${row.id}`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the bank payment.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["Student Name", "Transaction", "Date", "Amount", "Note", "File", "Status"],
        ...filtered.map((row) => [
          row.studentName,
          row.transactionRef,
          materialPrettyDate(row.paidOn),
          feesMoney(row.amount),
          row.note,
          row.fileName,
          labelBankStatus(row.status),
        ]),
      ],
      format,
      "bank-payment",
    );
  }

  return (
    <section className="vb-page sec-page ms-page bp-page">
      <div className="aq-top print:hidden">
        <h1>Bank Payment</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Fees Collection</span>
          <span>|</span>
          <strong>Bank Payment</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <form className="sa-card ms-criteria print:hidden" onSubmit={(event) => void onSearch(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="ms-filters bp-filters">
          <label className="sa-field">
            <span>Date Range</span>
            <DateRangePicker from={from} to={to} onChange={(nextFrom, nextTo) => { setFrom(nextFrom); setTo(nextTo); }} />
          </label>
          <label className="sa-field">
            <span>Class</span>
            <SearchSelect
              value={classId}
              onChange={(value) => {
                setClassId(value);
                setSectionId("");
              }}
              options={classes.map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Select Class"
              heading="Select Class"
            />
          </label>
          <label className="sa-field">
            <span>Section</span>
            <SearchSelect
              value={sectionId}
              onChange={setSectionId}
              options={sections.map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Select Section"
              heading="Select Section"
            />
          </label>
          <label className="sa-field">
            <span>Status</span>
            <SearchSelect
              value={status}
              onChange={setStatus}
              options={[
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "rejected", label: "Reject" },
              ]}
              placeholder="Status"
              heading="Status"
            />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      <div className="vb-list aq-card sec-list sm-list ms-list">
        <div className="sm-list-head print:hidden">
          <h2>Bank Payment List</h2>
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
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>{sortHead("student", "Student Name")}</th>
                <th>{sortHead("transaction", "View Transaction")}</th>
                <th>{sortHead("date", "Date")}</th>
                <th>{sortHead("amount", "Amount")}</th>
                <th>{sortHead("note", "Note")}</th>
                <th>{sortHead("file", "File")}</th>
                <th>{sortHead("status", "Status")}</th>
                <th>
                  <span className="sec-sort">
                    Actions <i className="fa-solid fa-sort" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.studentName}</td>
                    <td>
                      <button className="bp-link" type="button" onClick={() => void openDetail(row)}>
                        View
                      </button>
                    </td>
                    <td>{materialPrettyDate(row.paidOn)}</td>
                    <td>{feesMoney(row.amount)}</td>
                    <td>{row.note || "—"}</td>
                    <td>
                      {row.hasFile ? (
                        <button className="bp-link" type="button" onClick={() => void openDetail(row)}>
                          {row.fileName || "File"}
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <span className={`el-status is-${row.status}`}>{labelBankStatus(row.status)}</span>
                    </td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button type="button" onClick={() => void openDetail(row)}>
                              View
                            </button>
                            {row.status === "pending" ? (
                              <>
                                <button type="button" onClick={() => void decide(row, "approved")}>
                                  Approve
                                </button>
                                <button type="button" onClick={() => void decide(row, "rejected")}>
                                  Reject
                                </button>
                              </>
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
            {filtered.length === 0
              ? null
              : Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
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

      {detail ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="bank-tx-title">
          <div className="aq-modal sc-modal">
            <header>
              <h2 id="bank-tx-title">View Transaction</h2>
              <button type="button" aria-label="Close" onClick={() => setDetail(null)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              <p>
                <strong>{detail.studentName}</strong> · {feesMoney(detail.amount)} · {materialPrettyDate(detail.paidOn)}
              </p>
              <p>{detail.transactionRef || detail.note || "No transaction detail."}</p>
              {detail.fileData ? (
                <p>
                  <a className="bp-link" href={detail.fileData} download={detail.fileName || "bank-slip"} target="_blank" rel="noreferrer">
                    {detail.fileName || "Open file"}
                  </a>
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
