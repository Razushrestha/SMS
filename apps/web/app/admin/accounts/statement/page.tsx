"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Point = { date: string; amount: string };
type Row = {
  id: string;
  entryDate: string;
  description: string;
  income: string;
  expense: string;
  netBalance: string;
  reference: string;
  headName: string;
  source?: string;
};

type Statement = {
  from: string;
  to: string;
  income: string;
  expense: string;
  net: string;
  incomePercent: number;
  expensePercent: number;
  marginPercent: number;
  dailyIncome: Point[];
  dailyExpense: Point[];
  ledger: Row[];
};

const PAGE_SIZE = 10;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthStart() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
}

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDay(value: string, style: "short" | "long" = "short") {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  if (style === "long") return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} ${year}`;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

function parseAmount(value: string | number | null | undefined) {
  const n = Number(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(value: string | number | null | undefined) {
  const n = parseAmount(value);
  const abs = Math.round(Math.abs(n) * 100) / 100;
  const [whole, fraction] = abs.toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const amount = fraction === "00" ? grouped : `${grouped}.${fraction}`;
  return `${n < 0 ? "-" : ""}Rs ${amount}`;
}

function Amount({ value, tone }: { value: string | number | null | undefined; tone?: "in" | "out" }) {
  return <span className={tone ? `stmt-amt stmt-${tone}` : "stmt-amt"}>{formatMoney(value)}</span>;
}

function Spark({ points, color }: { points: Point[]; color: string }) {
  const values = points.map((point) => Number(point.amount) || 0);
  const max = Math.max(...values, 1);
  const width = 280;
  const height = 56;
  const path = values
    .map((value, index) => {
      const x = values.length <= 1 ? width / 2 : (index / (values.length - 1)) * width;
      const y = height - 8 - (value / max) * (height - 16);
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="stmt-spark" preserveAspectRatio="none" aria-hidden>
      <path d={path || `M0 ${height / 2} L${width} ${height / 2}`} fill="none" stroke={color} strokeWidth="2.4" />
    </svg>
  );
}

export default function StatementPage() {
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [showReferences, setShowReferences] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(nextFrom = from, nextTo = to) {
    const data = await api<Statement>(`/statement?from=${nextFrom}&to=${nextTo}`);
    setStatement(data);
    setFrom(data.from);
    setTo(data.to);
    setPage(1);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!statement) return [];
    if (!q) return statement.ledger;
    return statement.ledger.filter((row) =>
      [row.entryDate, row.description, row.headName, row.reference, row.income, row.expense, row.netBalance]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [search, statement]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const startIndex = rows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(page * PAGE_SIZE, rows.length);

  async function applyRange(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await load(from, to);
      setPickerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the statement");
    } finally {
      setBusy(false);
    }
  }

  async function resetBalance() {
    if (!confirm("Post an offsetting entry so this range nets to zero?")) return;
    setError("");
    setBusy(true);
    try {
      await api("/statement/reset-balance", { method: "POST", body: JSON.stringify({ from, to }) });
      await load(from, to);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset the balance");
    } finally {
      setBusy(false);
    }
  }

  async function clearManual() {
    if (!confirm("Remove manual income, expense, and reset rows in this date range? Fee and salary rows stay.")) return;
    setError("");
    setBusy(true);
    try {
      await api("/statement/clear", { method: "POST", body: JSON.stringify({ from, to }) });
      await load(from, to);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear the range");
    } finally {
      setBusy(false);
    }
  }

  function exportRows(kind: "copy" | "csv" | "excel") {
    const header = ["DATE", "DESCRIPTION", "EXPENSE", "INCOME", "NET BALANCE"];
    if (showReferences) header.splice(2, 0, "REFERENCE");
    const lines = [
      header,
      ...rows.map((row) => {
        const cells = [row.entryDate, row.description, row.expense, row.income, row.netBalance];
        if (showReferences) cells.splice(2, 0, row.reference);
        return cells;
      }),
    ];
    const text = lines.map((line) => line.join("\t")).join("\n");
    const csv = lines
      .map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    if (kind === "copy") {
      void navigator.clipboard.writeText(text);
      return;
    }
    const blob = new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `account-statement.${kind === "excel" ? "xls" : "csv"}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function printPage() {
    window.print();
  }

  return (
    <PageChrome className="stmt-page" icon="fa-light fa-folder" crumbs={[{ label: "Accounts", href: "/admin/accounts" }, { label: "Account Statement" }]}>
      {error ? <p className="stmt-error">{error}</p> : null}

      <section className="stmt-overview">
        <header>
          <h2>
            <i className="fa-solid fa-chart-pie" /> Financial Overview
          </h2>
          <span>
            {formatDay(from, "long")} - {formatDay(to, "long")}
          </span>
        </header>
        <div className="stmt-overview-grid">
          <div className="stmt-rings">
            <figure>
              <figcaption>
                INCOME
                <strong><Amount value={statement?.income ?? 0} tone="in" /></strong>
              </figcaption>
            </figure>
            <figure>
              <figcaption>
                EXPENSE
                <strong><Amount value={statement?.expense ?? 0} tone="out" /></strong>
              </figcaption>
            </figure>
            <figure>
              <figcaption>
                NET MARGIN
                <strong><Amount value={statement?.net ?? 0} /></strong>
              </figcaption>
            </figure>
          </div>
          <div className="stmt-sparks">
            <article>
              <span>DAILY INCOME</span>
              <Spark points={statement?.dailyIncome ?? []} color="#34d399" />
            </article>
            <article>
              <span>DAILY EXPENSE</span>
              <Spark points={statement?.dailyExpense ?? []} color="#fb7185" />
            </article>
          </div>
        </div>
      </section>

      <section className="stmt-toolbar no-print">
        <div className="stmt-range">
          <button type="button" className="stmt-range-btn" onClick={() => setPickerOpen((open) => !open)}>
            <i className="fa-regular fa-calendar" /> {formatDay(from)} – {formatDay(to)}{" "}
            <i className="fa-solid fa-chevron-down" />
          </button>
          {pickerOpen ? (
            <form className="stmt-range-pop" onSubmit={applyRange}>
              <label>
                From
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label>
                To
                <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
              <button className="esk-btn-primary" type="submit" disabled={busy}>
                Apply
              </button>
            </form>
          ) : null}
        </div>
        <div className="stmt-tools">
          <label className="stmt-switch">
            <input type="checkbox" checked={showReferences} onChange={(e) => setShowReferences(e.target.checked)} />
            Show References
          </label>
          <button type="button" className="stmt-reset" onClick={resetBalance} disabled={busy}>
            <i className="fa-solid fa-rotate-right" /> Reset Balance
          </button>
          <button type="button" className="stmt-trash" onClick={clearManual} disabled={busy} aria-label="Clear manual rows">
            <i className="fa-regular fa-trash-can" />
          </button>
        </div>
      </section>

      <section className="stmt-records">
        <header>
          <h2>
            <i className="fa-regular fa-file-lines" /> Statement Records
          </h2>
        </header>
        <div className="stmt-export no-print">
          <div>
            <button type="button" onClick={() => exportRows("copy")}>
              Copy
            </button>
            <button type="button" onClick={() => exportRows("csv")}>
              CSV
            </button>
            <button type="button" onClick={() => exportRows("excel")}>
              Excel
            </button>
            <button type="button" onClick={printPage}>
              PDF
            </button>
            <button type="button" onClick={printPage}>
              Print
            </button>
          </div>
          <label>
            Search:
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </label>
        </div>
        <div className="stmt-table-wrap">
          <table className="stmt-table">
            <thead>
              <tr>
                <th>DATE</th>
                <th>DESCRIPTION</th>
                {showReferences ? <th>REFERENCE</th> : null}
                <th>EXPENSE</th>
                <th>INCOME</th>
                <th>NET BALANCE</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={showReferences ? 6 : 5} className="stmt-empty">
                    No data available in table
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDay(row.entryDate, "long")}</td>
                    <td>{row.description}</td>
                    {showReferences ? <td>{row.reference}</td> : null}
                    <td>{Number(row.expense) ? <Amount value={row.expense} tone="out" /> : ""}</td>
                    <td>{Number(row.income) ? <Amount value={row.income} tone="in" /> : ""}</td>
                    <td><Amount value={row.netBalance} /></td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={showReferences ? 3 : 2} className="stmt-totals-label">
                  Totals
                </td>
                <td><Amount value={statement?.expense ?? 0} tone="out" /></td>
                <td><Amount value={statement?.income ?? 0} tone="in" /></td>
                <td><Amount value={statement?.net ?? 0} /></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <footer className="stmt-pager">
          <span>
            Showing {startIndex} to {endIndex} of {rows.length} entries
          </span>
          {pages > 1 ? (
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </button>
              <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </div>
          ) : null}
        </footer>
      </section>
    </PageChrome>
  );
}
