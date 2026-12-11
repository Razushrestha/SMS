"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Row = {
  id: string;
  receiptNo: string | null;
  invoiceNo: string;
  name: string;
  registrationNo: string;
  className: string;
  deposit: string;
  method: string;
  paidOn: string;
  status: string;
  reference: string;
};

function monthStart() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
}
function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function PaymentHistoryPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [q, setQ] = useState("");
  const [method, setMethod] = useState("");
  const [error, setError] = useState("");

  async function load(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    try {
      setRows(await api<Row[]>(`/fees/history?from=${from}&to=${to}&q=${encodeURIComponent(q)}&method=${encodeURIComponent(method)}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load history");
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function csv() {
    const header = ["Receipt", "Invoice", "Student", "Reg", "Class", "Amount", "Method", "Date", "Status"];
    const text = [header, ...rows.map((row) => [row.receiptNo, row.invoiceNo, row.name, row.registrationNo, row.className, row.deposit, row.method, row.paidOn, row.status])]
      .map((line) => line.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([text], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "payment-history.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <PageChrome className="fm-page" icon="fa-light fa-clock" crumbs={[{ label: "Fees", href: "/admin/fees" }, { label: "Payment History" }]}>
      <form className="fm-filters" onSubmit={load}>
        <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label>Method
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="">All</option>
            <option value="cash">Cash</option>
            <option value="bank">Bank Transfer</option>
            <option value="cheque">Cheque</option>
            <option value="wallet">Wallet</option>
            <option value="online">Online</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, reg, receipt" /></label>
        <button className="esk-btn-primary" type="submit">Filter</button>
        <button className="esk-btn-ghost" type="button" onClick={csv}>Excel</button>
      </form>
      {error ? <p className="fm-error">{error}</p> : null}
      <section className="fm-table">
        <table>
          <thead>
            <tr>
              {["Receipt", "Invoice", "Student", "Admission", "Class", "Amount", "Method", "Date", "Status"].map((label) => <th key={label}>{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={9}>No transactions in this range.</td></tr> : rows.map((row) => (
              <tr key={row.id}>
                <td>{row.receiptNo || "—"}</td>
                <td>{row.invoiceNo || "—"}</td>
                <td>{row.name}</td>
                <td>{row.registrationNo}</td>
                <td>{row.className}</td>
                <td>{row.deposit}</td>
                <td>{row.method}</td>
                <td>{row.paidOn}</td>
                <td>{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </PageChrome>
  );
}
