"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Payment = { id: string; receiptNo: string | null; name: string; registrationNo: string; deposit: string; paidOn: string; status: string };
type Refund = { id: string; receiptNo: string; name: string; registrationNo: string; amount: string; reason: string; method: string; status: string; paid: string };

function monthStart() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
}
function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function RefundsPage() {
  const [rows, setRows] = useState<Refund[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const [list, history] = await Promise.all([
      api<Refund[]>("/fees/refunds"),
      api<Payment[]>(`/fees/history?from=${monthStart()}&to=${today()}`),
    ]);
    setRows(list);
    setPayments(history.filter((row) => row.status === "posted"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await api("/fees/refunds", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())) });
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request the refund");
    }
  }

  return (
    <PageChrome className="fm-page" icon="fa-light fa-rotate-left" crumbs={[{ label: "Fees", href: "/admin/fees" }, { label: "Fee Refunds" }]}>
      <div className="fm-split">
        <form className="fm-form" onSubmit={save}>
          <h3>Request refund</h3>
          <label>Payment
            <select name="paymentId" required>
              <option value="">Select posted payment</option>
              {payments.map((row) => (
                <option key={row.id} value={row.id}>{row.receiptNo || row.id.slice(0, 8)} · {row.name} · {row.deposit}</option>
              ))}
            </select>
          </label>
          <label>Amount<input name="amount" type="number" min="0.01" step="0.01" required /></label>
          <label>Method
            <select name="method" defaultValue="cash">
              <option value="cash">Cash</option>
              <option value="bank">Bank Transfer</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>Reference<input name="reference" /></label>
          <label>Reason<input name="reason" required /></label>
          {error ? <p className="fm-error">{error}</p> : null}
          <button className="esk-btn-primary" type="submit">Submit for approval</button>
        </form>
        <section className="fm-table">
          <table>
            <thead><tr><th>Refund no</th><th>Student</th><th>Amount</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={5}>No refunds yet.</td></tr> : rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.receiptNo}</td>
                  <td>{row.registrationNo} · {row.name}</td>
                  <td>{row.amount}</td>
                  <td>{row.status}</td>
                  <td>
                    {row.status === "pending" ? (
                      <>
                        <button type="button" onClick={() => api(`/fees/refunds/${row.id}/approve`, { method: "POST" }).then(load).catch((err: Error) => setError(err.message))}>Approve</button>
                        <button type="button" className="danger" onClick={() => api(`/fees/refunds/${row.id}/reject`, { method: "POST" }).then(load).catch((err: Error) => setError(err.message))}>Reject</button>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </PageChrome>
  );
}
