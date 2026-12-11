"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Field, control } from "@/components/auth-card";
import { FilterCard, PageChrome } from "@/components/page-chrome";
import { api, type Institute } from "@/lib/api";

type Row = {
  className: string;
  monthlyFee: string;
  admission: string;
  registration: string;
  art: string;
  transport: string;
  books: string;
  uniform: string;
  fine: string;
  others: string;
  total: string;
};

type Plan = { id: string; name: string; categoryId: string; categoryName: string; classId: string | null; className: string | null; amount: string; frequency: string; dueDay: number; active: boolean };
type Category = { id: string; name: string };
type ClassRow = { id: string; name: string };

function thisMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function FeeStructurePage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [month, setMonth] = useState(thisMonth());
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);

  useEffect(() => {
    Promise.all([
      api<{ institute: Institute }>("/institute").then((profile) => setInstitute(profile.institute)),
      api<Plan[]>("/fees/plans").then(setPlans),
      api<Category[]>("/fees/categories").then(setCategories),
      api<ClassRow[]>("/classes").then(setClasses),
    ]).catch((err: Error) => setError(err.message));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextMonth = String(new FormData(event.currentTarget).get("month"));
    setMonth(nextMonth);
    setError("");
    try {
      const result = await api<{ rows: Row[] }>(`/fees/structure?month=${nextMonth}`);
      setRows(result.rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the fee structure");
    }
  }

  return (
    <PageChrome
      icon="fa-light fa-sitemap"
      crumbs={[{ label: "Fee Configuration", href: "/admin/fees/structure" }, { label: "Fee Structure" }]}
      actions={<Link className="esk-btn-ghost print:hidden" href="/admin/fees">Collect fees</Link>}
    >
      <p className="mb-3 max-w-2xl text-sm text-[var(--esk-muted)] print:hidden">Class monthly fee plus the particular that applies to the whole class. Student discounts and previous balances are added on the invoice.</p>
      <div className="print:hidden">
        <FilterCard>
          <form className="contents" onSubmit={onSubmit}>
            <Field label="Month"><input className={control} name="month" type="month" defaultValue={thisMonth()} required /></Field>
            <button className="esk-btn-primary mb-1" type="submit"><i className="fa-light fa-list" /> Show</button>
          </form>
        </FilterCard>
      </div>
      {error ? <p className="text-sm text-red-600 print:hidden">{error}</p> : null}
      {rows ? (
        <div className="mt-4 space-y-3">
          <div className="flex justify-end print:hidden">
            <button className="esk-btn-primary" type="button" onClick={() => window.print()} disabled={!rows.length}>
              <i className="fa-light fa-print" /> Print
            </button>
          </div>
          {rows.length === 0 ? (
            <div className="esk-empty">
              <div><i className="fa-light fa-sitemap" /></div>
              <h5>No Classes Yet</h5>
              <p>Add classes before viewing fee structure.</p>
            </div>
          ) : (
            <article className="esk-report-doc">
              <header className="esk-letter-head">
                {institute?.logoUrl ? <img alt="" src={institute.logoUrl} /> : <i className="fa-light fa-sitemap text-2xl text-[var(--esk-purple)]" />}
                <div>
                  <h2>Fee structure</h2>
                  <p>{institute?.name ?? "School"} · {month}</p>
                </div>
              </header>
              <div className="overflow-x-auto">
                <table className="esk-receipt-table">
                  <thead>
                    <tr>
                      {["Class", "Monthly", "Admission", "Registration", "Art", "Transport", "Books", "Uniform", "Fine", "Others", "Total"].map((label) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.className}>
                        <td>{row.className}</td>
                        <td>{row.monthlyFee}</td>
                        <td>{row.admission}</td>
                        <td>{row.registration}</td>
                        <td>{row.art}</td>
                        <td>{row.transport}</td>
                        <td>{row.books}</td>
                        <td>{row.uniform}</td>
                        <td>{row.fine}</td>
                        <td>{row.others}</td>
                        <td>{row.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}
        </div>
      ) : null}
      <div className="fm-split print:hidden mt-6">
        <form
          className="fm-form"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            try {
              await api("/fees/plans", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())) });
              event.currentTarget.reset();
              setPlans(await api<Plan[]>("/fees/plans"));
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not save the structure");
            }
          }}
        >
          <h3>Named fee structures</h3>
          <p className="fm-hint">Changing a structure does not rewrite invoices already issued.</p>
          <label>Fee name<input name="name" required /></label>
          <label>Category
            <select name="categoryId" required>
              <option value="">Select</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>Class
            <select name="classId">
              <option value="">All classes</option>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>Amount<input name="amount" type="number" min="0" step="0.01" required /></label>
          <label>Frequency
            <select name="frequency" defaultValue="monthly">
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half_yearly">Half-yearly</option>
              <option value="yearly">Yearly</option>
              <option value="one_time">One-time</option>
            </select>
          </label>
          <label>Due day<input name="dueDay" type="number" min="1" max="28" defaultValue={10} /></label>
          <button className="esk-btn-primary" type="submit">Save structure</button>
        </form>
        <section className="fm-table">
          <table>
            <thead><tr><th>Name</th><th>Category</th><th>Class</th><th>Amount</th><th>Frequency</th><th /></tr></thead>
            <tbody>
              {plans.length === 0 ? <tr><td colSpan={6}>No named structures yet. Class monthly fees still apply.</td></tr> : plans.map((plan) => (
                <tr key={plan.id}>
                  <td>{plan.name}</td>
                  <td>{plan.categoryName}</td>
                  <td>{plan.className || "All"}</td>
                  <td>{plan.amount}</td>
                  <td>{plan.frequency}</td>
                  <td>
                    <button type="button" onClick={() => api(`/fees/plans/${plan.id}/duplicate`, { method: "POST" }).then(() => api<Plan[]>("/fees/plans").then(setPlans))}>Duplicate</button>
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
