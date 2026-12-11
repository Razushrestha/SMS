"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Student = { id: string; name: string; registrationNo: string };
type Discount = { id: string; name: string; registrationNo: string; className: string; kind: string; mode: string; value: string; fromMonth: string; toMonth: string; reason: string; status: string };

function thisMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function DiscountsPage() {
  const [rows, setRows] = useState<Discount[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const [list, people] = await Promise.all([api<Discount[]>("/fees/discounts"), api<Student[]>("/students")]);
    setRows(list);
    setStudents(people);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await api("/fees/discounts", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())) });
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the discount");
    }
  }

  return (
    <PageChrome className="fm-page" icon="fa-light fa-percent" crumbs={[{ label: "Fees", href: "/admin/fees" }, { label: "Discounts & Scholarships" }]}>
      <div className="fm-split">
        <form className="fm-form" onSubmit={save}>
          <h3>Apply concession</h3>
          <label>Student
            <select name="studentId" required>
              <option value="">Select student</option>
              {students.map((student) => <option key={student.id} value={student.id}>{student.registrationNo} · {student.name}</option>)}
            </select>
          </label>
          <label>Discount type
            <select name="kind" required>
              <option value="merit">Merit Scholarship</option>
              <option value="need">Need-Based Scholarship</option>
              <option value="sibling">Sibling Discount</option>
              <option value="staff">Staff Discount</option>
              <option value="special">Special Concession</option>
            </select>
          </label>
          <label>Mode
            <select name="mode">
              <option value="percent">Percentage</option>
              <option value="fixed">Fixed amount</option>
              <option value="waiver">Full waiver</option>
            </select>
          </label>
          <label>Value<input name="value" type="number" min="0" step="0.01" defaultValue="0" /></label>
          <label>From month<input name="fromMonth" type="month" defaultValue={thisMonth()} required /></label>
          <label>To month<input name="toMonth" type="month" defaultValue={thisMonth()} required /></label>
          <label>Reason<input name="reason" required /></label>
          {error ? <p className="fm-error">{error}</p> : null}
          <button className="esk-btn-primary" type="submit">Submit for approval</button>
        </form>
        <section className="fm-table">
          <table>
            <thead><tr><th>Student</th><th>Type</th><th>Value</th><th>Period</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={6}>No discounts yet.</td></tr> : rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.registrationNo} · {row.name}</td>
                  <td>{row.kind}</td>
                  <td>{row.mode === "waiver" ? "Waiver" : row.value}</td>
                  <td>{row.fromMonth} – {row.toMonth}</td>
                  <td>{row.status}</td>
                  <td>
                    {row.status === "pending" ? (
                      <>
                        <button type="button" onClick={() => api(`/fees/discounts/${row.id}/approve`, { method: "POST" }).then(load).catch((err: Error) => setError(err.message))}>Approve</button>
                        <button type="button" className="danger" onClick={() => api(`/fees/discounts/${row.id}/reject`, { method: "POST" }).then(load).catch((err: Error) => setError(err.message))}>Reject</button>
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
