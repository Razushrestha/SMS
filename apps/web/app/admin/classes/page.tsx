"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Employee = { id: string; name: string; status: string };
type ClassRow = {
  id: string;
  name: string;
  monthlyFee: string;
  teacherId: string;
  teacherName: string;
  studentCount: number;
  boys: number;
  girls: number;
  unspecified: number;
};

function percent(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function Ring({ value, label, count, tone }: { value: number; label: string; count: number; tone: "boys" | "girls" | "na" }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const dash = (Math.max(0, Math.min(100, value)) / 100) * c;
  return (
    <div className={`cl-ring cl-ring-${tone}`}>
      <div className="cl-ring-dial">
        <svg viewBox="0 0 72 72" aria-hidden>
          <circle className="cl-ring-track" cx="36" cy="36" r={r} />
          <circle
            className="cl-ring-value"
            cx="36"
            cy="36"
            r={r}
            strokeDasharray={`${dash} ${c}`}
            transform="rotate(-90 36 36)"
          />
        </svg>
        <strong>{value}%</strong>
      </div>
      <span>{label}</span>
      <em>{count}</em>
    </div>
  );
}

export default function ClassesPage() {
  const [teachers, setTeachers] = useState<Employee[]>([]);
  const [rows, setRows] = useState<ClassRow[]>([]);
  const [error, setError] = useState("");
  const [view, setView] = useState<"grid" | "form">("grid");
  const [editing, setEditing] = useState<ClassRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [monthlyFee, setMonthlyFee] = useState("");
  const [teacherId, setTeacherId] = useState("");

  async function load() {
    const [people, list] = await Promise.all([api<Employee[]>("/employees"), api<ClassRow[]>("/classes")]);
    setTeachers(people.filter((person) => person.status === "active"));
    setRows(list);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1") {
      setEditing(null);
      setName("");
      setMonthlyFee("");
      setTeacherId("");
      setView("form");
    }
  }, []);

  async function openCreate() {
    setEditing(null);
    setName("");
    setMonthlyFee("");
    setTeacherId("");
    setError("");
    setView("form");
    try {
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load teachers");
    }
  }

  async function openEdit(row: ClassRow) {
    setEditing(row);
    setName(row.name);
    setMonthlyFee(String(Number(row.monthlyFee)));
    setTeacherId(row.teacherId);
    setError("");
    setView("form");
    try {
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load teachers");
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api(editing ? `/classes/${editing.id}` : "/classes", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({ name, monthlyFee, teacherId }),
      });
      await load();
      setView("grid");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the class");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ClassRow) {
    if (!confirm(`Delete ${row.name}? Students in this class are removed permanently.`)) return;
    try {
      await api(`/classes/${row.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the class");
    }
  }

  return (
    <PageChrome icon="fa-light fa-chalkboard" crumbs={[{ label: "Classes", href: "/admin/classes" }, { label: "All Classes" }]}>
      {view === "form" ? (
        <form className="cl-form" onSubmit={onSubmit}>
          <div className="cl-form-head">
            <span>{editing ? "2" : "1"}</span>
            <h1>{editing ? "Edit Class Details" : "New Class Details"}</h1>
          </div>
          {teachers.length === 0 ? (
            <p className="cl-empty-note">Add an employee before creating a class.</p>
          ) : (
            <>
              <label className="cl-field">
                Class name *
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Grade 5 – A" maxLength={80} required />
              </label>
              <label className="cl-field">
                Monthly tuition fees *
                <input value={monthlyFee} onChange={(event) => setMonthlyFee(event.target.value)} type="number" min="0" step="0.01" placeholder="Enter fee amount" required />
              </label>
              <label className="cl-field">
                Select class teacher *
                <select value={teacherId} onChange={(event) => setTeacherId(event.target.value)} required>
                  <option value="">-- Choose a teacher --</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {error ? <p className="cl-error">{error}</p> : null}
          <div className="cl-form-actions">
            <button type="button" className="cl-back" onClick={() => { setView("grid"); setError(""); }}>
              ← Back
            </button>
            <button className="cl-create" disabled={busy || teachers.length === 0}>
              + {editing ? "Update Class" : "Create Class"}
            </button>
          </div>
        </form>
      ) : (
        <>
          {error ? <p className="cl-error">{error}</p> : null}
          <div className="cl-grid">
            {rows.map((row) => {
              const total = row.studentCount ?? 0;
              return (
                <article className="cl-card" key={row.id}>
                  <div className="cl-card-top">
                    <strong title={row.name}>{row.name}</strong>
                    <div className="cl-card-actions">
                      <button type="button" aria-label={`Edit ${row.name}`} onClick={() => openEdit(row)}>
                        <i className="fa-light fa-pen-to-square" />
                      </button>
                      <button type="button" className="danger" aria-label={`Delete ${row.name}`} onClick={() => remove(row)}>
                        <i className="fa-light fa-trash" />
                      </button>
                    </div>
                  </div>
                  <div className="cl-card-title">
                    <span className="cl-cap"><i className="fa-solid fa-graduation-cap" /></span>
                    <div>
                      <h2>{total}</h2>
                      <p>Students</p>
                    </div>
                  </div>
                  <div className="cl-rings">
                    <Ring value={percent(row.boys, total)} label="Boys" count={row.boys ?? 0} tone="boys" />
                    <Ring value={percent(row.girls, total)} label="Girls" count={row.girls ?? 0} tone="girls" />
                    <Ring value={total === 0 ? 0 : percent(row.unspecified, total)} label="N/A" count={row.unspecified ?? 0} tone="na" />
                  </div>
                </article>
              );
            })}
            <button type="button" className="cl-add" onClick={openCreate}>
              <span>+</span>
              <strong>Add New Class</strong>
              <em>Create a new class with sections</em>
            </button>
          </div>
        </>
      )}
    </PageChrome>
  );
}
