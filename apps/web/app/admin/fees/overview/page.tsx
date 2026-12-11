"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Overview = {
  month: string;
  from: string;
  to: string;
  totals: { assigned: string; collected: string; outstanding: string; overdue: string; discounts: string; refunds: string; pendingStudents: number };
  monthly: Array<{ date: string; amount: string }>;
  daily: Array<{ date: string; amount: string }>;
  classes: Array<{ name: string; collected: string; assigned: string }>;
  methods: Array<{ name: string; amount: string }>;
  recentPayments: Array<{ id: string; name: string; amount: string; method: string; paidOn: string; receiptNo: string | null }>;
  recentInvoices: Array<{ id: string; name: string; invoice: string; total: string; status: string; issuedOn: string }>;
  upcomingDues: Array<{ name: string; dueDate: string; total: string; invoice: string }>;
  topOutstanding: Array<{ name: string; registrationNo: string; className: string; owing: string }>;
};

function thisMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function FeesOverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [month, setMonth] = useState(thisMonth);
  const [error, setError] = useState("");

  async function load(next = month) {
    setData(await api<Overview>(`/fees/overview?month=${next}`));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await load(month);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load overview");
    }
  }

  const cards = data
    ? [
        ["Total Fees Assigned", data.totals.assigned],
        ["Total Fees Collected", data.totals.collected],
        ["Total Outstanding", data.totals.outstanding],
        ["Total Overdue", data.totals.overdue],
        ["Total Discounts", data.totals.discounts],
        ["Total Refunds", data.totals.refunds],
        ["Students with pending fees", String(data.totals.pendingStudents)],
      ]
    : [];

  return (
    <PageChrome className="fm-page" icon="fa-light fa-money-bill" crumbs={[{ label: "Fees", href: "/admin/fees" }, { label: "Fees Overview" }]}>
      <form className="fm-filters" onSubmit={onSubmit}>
        <label>
          Month
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
        <button className="esk-btn-primary" type="submit">Apply</button>
      </form>
      {error ? <p className="fm-error">{error}</p> : null}
      <div className="fm-cards">
        {cards.map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      {data ? (
        <div className="fm-grid">
          <section>
            <h3>Class-wise collection</h3>
            <table>
              <thead><tr><th>Class</th><th>Assigned</th><th>Collected</th></tr></thead>
              <tbody>
                {data.classes.length === 0 ? <tr><td colSpan={3}>No invoices in this range.</td></tr> : data.classes.map((row) => (
                  <tr key={row.name}><td>{row.name}</td><td>{row.assigned}</td><td>{row.collected}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Payment methods</h3>
            <table>
              <thead><tr><th>Method</th><th>Amount</th></tr></thead>
              <tbody>
                {data.methods.length === 0 ? <tr><td colSpan={2}>No collections yet.</td></tr> : data.methods.map((row) => (
                  <tr key={row.name}><td>{row.name}</td><td>{row.amount}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Daily collection</h3>
            <table>
              <thead><tr><th>Date</th><th>Amount</th></tr></thead>
              <tbody>
                {data.daily.length === 0 ? <tr><td colSpan={2}>No daily totals.</td></tr> : data.daily.map((row) => (
                  <tr key={row.date}><td>{row.date}</td><td>{row.amount}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Recent payments</h3>
            <table>
              <thead><tr><th>Student</th><th>Amount</th><th>Method</th></tr></thead>
              <tbody>
                {data.recentPayments.length === 0 ? <tr><td colSpan={3}>No payments.</td></tr> : data.recentPayments.map((row) => (
                  <tr key={row.id}><td>{row.name}</td><td>{row.amount}</td><td>{row.method}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Upcoming due dates</h3>
            <table>
              <thead><tr><th>Student</th><th>Due</th><th>Invoice</th></tr></thead>
              <tbody>
                {data.upcomingDues.length === 0 ? <tr><td colSpan={3}>No upcoming dues.</td></tr> : data.upcomingDues.map((row) => (
                  <tr key={row.invoice}><td>{row.name}</td><td>{row.dueDate}</td><td>{row.invoice}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Top outstanding</h3>
            <table>
              <thead><tr><th>Student</th><th>Class</th><th>Owing</th></tr></thead>
              <tbody>
                {data.topOutstanding.length === 0 ? <tr><td colSpan={3}>No outstanding balances.</td></tr> : data.topOutstanding.map((row) => (
                  <tr key={row.registrationNo}><td>{row.name}</td><td>{row.className}</td><td>{row.owing}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      ) : null}
    </PageChrome>
  );
}
