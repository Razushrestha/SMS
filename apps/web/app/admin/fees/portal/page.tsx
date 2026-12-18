"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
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
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready) return;
    api<Portal>("/fees/portal").then(setData).catch((err: Error) => setError(err.message));
  }, [ready]);

  async function submitBank(event: FormEvent<HTMLFormElement>, studentId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    const file = payload.get("file");
    setBusy(true);
    setError("");
    setNote("");
    try {
      let fileData = "";
      let fileName = "";
      if (file instanceof File && file.size > 0) {
        if (file.size > 500 * 1024) throw new Error("Slip must be 500 KB or smaller.");
        fileName = file.name;
        fileData = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not read the slip."));
          reader.readAsDataURL(file);
        });
      }
      await api("/fees/bank-payments", {
        method: "POST",
        body: JSON.stringify({
          studentId,
          amount: payload.get("amount"),
          paidOn: payload.get("paidOn"),
          note: payload.get("note"),
          transactionRef: payload.get("transactionRef"),
          fileName,
          fileData,
        }),
      });
      form.reset();
      setNote("Bank payment submitted for review.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the bank payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageChrome className="fm-page" icon="fa-light fa-file-invoice" crumbs={isPortal ? [{ label: "My Fees" }] : [{ label: "Fees", href: "/admin/fees" }, { label: "My Fees" }]}>
      {isPortal && me ? <StudentPanelHead title="My Fees" hint={`${me.name} · ${me.registrationNo}`} /> : null}
      {error ? <p className="fm-error">{error}</p> : null}
      {note ? <p className="fm-ok">{note}</p> : null}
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
          <form className="fm-form" onSubmit={(event) => void submitBank(event, student.id)}>
            <h4>Submit bank payment</h4>
            <label>Amount<input className={control} name="amount" type="number" min="0.01" step="0.01" required /></label>
            <label>Date<input className={control} name="paidOn" type="date" defaultValue={today()} required /></label>
            <label>Transaction<input className={control} name="transactionRef" /></label>
            <label>Note<input className={control} name="note" /></label>
            <label>Slip<input className={control} name="file" type="file" accept="image/png,image/jpeg,application/pdf" /></label>
            <button className="esk-btn-primary" type="submit" disabled={busy}>{busy ? "Sending…" : "Submit"}</button>
          </form>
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
