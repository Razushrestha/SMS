"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Plan = { id: string; name: string; classId: string | null; className: string | null; splits: number; dueDay: number; active: boolean };
type ClassRow = { id: string; name: string };
type Line = { name: string; month: string; dueDate: string };

function thisMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function InstallmentsPage() {
  const [rows, setRows] = useState<Plan[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [schedule, setSchedule] = useState<Line[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const [list, classList] = await Promise.all([api<Plan[]>("/fees/installments"), api<ClassRow[]>("/classes")]);
    setRows(list);
    setClasses(classList);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    setError("");
    try {
      await api("/fees/installments", { method: "POST", body: JSON.stringify({ ...data, active: true }) });
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the plan");
    }
  }

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSchedule(await api<Line[]>(`/fees/installment-schedule?month=${data.get("month")}&splits=${data.get("splits")}&dueDay=${data.get("dueDay")}`));
  }

  return (
    <PageChrome className="fm-page" icon="fa-light fa-calendar-days" crumbs={[{ label: "Fee Configuration", href: "/admin/fees/installments" }, { label: "Fee Installments & Due Dates" }]}>
      <div className="fm-split">
        <div>
          <form className="fm-form" onSubmit={save}>
            <h3>Installment plan</h3>
            <label>Name<input name="name" required placeholder="Monthly tuition" /></label>
            <label>Class
              <select name="classId">
                <option value="">All classes</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label>Splits<input name="splits" type="number" min="1" max="12" defaultValue={12} /></label>
            <label>Due day<input name="dueDay" type="number" min="1" max="28" defaultValue={10} /></label>
            {error ? <p className="fm-error">{error}</p> : null}
            <button className="esk-btn-primary" type="submit">Save plan</button>
          </form>
          <form className="fm-form" onSubmit={preview}>
            <h3>Preview due dates</h3>
            <label>Start month<input name="month" type="month" defaultValue={thisMonth()} required /></label>
            <label>Splits<input name="splits" type="number" min="1" max="12" defaultValue={12} /></label>
            <label>Due day<input name="dueDay" type="number" min="1" max="28" defaultValue={10} /></label>
            <button className="esk-btn-ghost" type="submit">Show schedule</button>
          </form>
        </div>
        <section className="fm-table">
          <h3>Saved plans</h3>
          <table>
            <thead><tr><th>Name</th><th>Class</th><th>Splits</th><th>Due day</th></tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={4}>No installment plans.</td></tr> : rows.map((row) => (
                <tr key={row.id}><td>{row.name}</td><td>{row.className || "All"}</td><td>{row.splits}</td><td>{row.dueDay}</td></tr>
              ))}
            </tbody>
          </table>
          {schedule.length ? (
            <>
              <h3>Upcoming installments</h3>
              <table>
                <thead><tr><th>Name</th><th>Month</th><th>Due date</th></tr></thead>
                <tbody>
                  {schedule.map((row) => <tr key={row.month}><td>{row.name}</td><td>{row.month}</td><td>{row.dueDate}</td></tr>)}
                </tbody>
              </table>
            </>
          ) : null}
        </section>
      </div>
    </PageChrome>
  );
}
