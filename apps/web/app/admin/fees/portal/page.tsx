"use client";

import { useEffect, useState } from "react";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { api } from "@/lib/api";
import { usePortalStudent } from "@/lib/portal-student";

type Portal = {
  students: Array<{
    id: string;
    name: string;
    registrationNo: string;
    className: string;
    outstanding: string;
    invoices: Array<{ invoiceNo: string; month: string; total: string; dueDate: string; status: string }>;
    payments: Array<{ receiptNo: string | null; month: string; amount: string; paidOn: string; method: string }>;
    discounts: Array<{ kind: string; mode: string; value: string; reason: string }>;
  }>;
};

export default function FeePortalPage() {
  const { ready, isPortal, me } = usePortalStudent();
  const [data, setData] = useState<Portal | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready) return;
    api<Portal>("/fees/portal").then(setData).catch((err: Error) => setError(err.message));
  }, [ready]);

  return (
    <PageChrome className="fm-page" icon="fa-light fa-file-invoice" crumbs={isPortal ? [{ label: "My Fees" }] : [{ label: "Fees", href: "/admin/fees" }, { label: "My Fees" }]}>
      {isPortal && me ? <StudentPanelHead title="My Fees" hint={`${me.name} · ${me.registrationNo}`} /> : null}
      {error ? <p className="fm-error">{error}</p> : null}
      {(data?.students ?? []).map((student) => (
        <section className="fm-table" key={student.id}>
          <h3>{student.name} · {student.className}</h3>
          <p>Outstanding {student.outstanding}</p>
          <h4>Invoices</h4>
          <table>
            <thead><tr><th>Invoice</th><th>Month</th><th>Total</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>
              {student.invoices.length === 0 ? <tr><td colSpan={5}>No invoices.</td></tr> : student.invoices.map((row) => (
                <tr key={row.invoiceNo}><td>{row.invoiceNo}</td><td>{row.month}</td><td>{row.total}</td><td>{row.dueDate}</td><td>{row.status}</td></tr>
              ))}
            </tbody>
          </table>
          <h4>Payments</h4>
          <table>
            <thead><tr><th>Receipt</th><th>Month</th><th>Amount</th><th>Date</th><th>Method</th></tr></thead>
            <tbody>
              {student.payments.length === 0 ? <tr><td colSpan={5}>No payments.</td></tr> : student.payments.map((row, index) => (
                <tr key={`${row.receiptNo}-${index}`}><td>{row.receiptNo || "—"}</td><td>{row.month}</td><td>{row.amount}</td><td>{row.paidOn}</td><td>{row.method}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </PageChrome>
  );
}
