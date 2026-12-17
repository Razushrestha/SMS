"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Field, control } from "@/components/auth-card";
import { ChildPicker } from "@/components/child-picker";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api, type Institute } from "@/lib/api";
import { today } from "@/lib/dates";
import { usePortalStudent } from "@/lib/portal-student";

type Subject = { id: string; name: string };
type Employee = { id: string; name: string; status: string };
type Row = {
  id: string;
  homeworkDate: string;
  classId: string;
  className: string;
  sectionId: string | null;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  setByEmployeeId: string | null;
  teacherName: string;
  detail: string;
  attachmentName: string | null;
};

const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"];
const PAGE_SIZE = 10;
const emptyForm = {
  date: today(),
  classId: "",
  sectionId: "",
  subjectId: "",
  setBy: "",
  detail: "",
};

export default function HomeworkPage() {
  const search = useSearchParams();
  const view = search.get("view") === "list" || search.get("view") === "report" ? search.get("view") : "add";
  const { ready, isPortal: isStudent, isParent, me, children, setMe, error: portalError } = usePortalStudent();
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Employee[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Row | null>(null);
  const [filterClassId, setFilterClassId] = useState("");
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<{ name: string; data: string } | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load(nextClassId?: string) {
    const query = nextClassId ? `?classId=${encodeURIComponent(nextClassId)}` : "";
    setRows(await api<Row[]>(`/learning/homework${query}`));
  }

  useEffect(() => {
    if (!ready) return;
    if (isStudent) {
      if (!me) return;
      Promise.all([
        load(me.classId),
        api<{ institute: Institute }>("/institute").then((profile) => setInstitute(profile.institute)),
      ]).catch((err: Error) => setError(err.message));
      return;
    }
    Promise.all([
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<Employee[]>("/employees"),
      api<{ institute: Institute }>("/institute"),
      load(),
    ])
      .then(([rooms, sectionRows, people, profile]) => {
        setClasses(rooms.map((row) => ({ ...row, sections: row.sections ?? [] })));
        setSections(sectionRows);
        setTeachers(people.filter((person) => person.status === "active"));
        setInstitute(profile.institute);
      })
      .catch((err: Error) => setError(err.message));
  }, [ready, isStudent, me]);

  useEffect(() => {
    if (!form.classId) {
      setSubjects([]);
      return;
    }
    api<Subject[]>(`/subjects?classId=${form.classId}`).then(setSubjects).catch((err: Error) => setError(err.message));
  }, [form.classId]);

  const sectionOptions = form.classId ? sectionsForClass(classes, form.classId, sections) : [];
  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return needle
      ? rows.filter((row) =>
          `${row.detail} ${row.className} ${row.sectionName} ${row.subjectName} ${row.teacherName}`.toLowerCase().includes(needle),
        )
      : rows;
  }, [rows, quick]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function pick<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") {
        next.sectionId = "";
        next.subjectId = "";
      }
      return next;
    });
  }

  async function onFile(selected: File | undefined) {
    setError("");
    if (!selected) {
      setFile(null);
      return;
    }
    if (!allowed.includes(selected.type) || selected.size > 100 * 1024) {
      setFile(null);
      setError("Attachment must be a JPG, PNG, GIF, WEBP, or PDF, and 100 KB or smaller");
      return;
    }
    const data = await selected.arrayBuffer();
    const bytes = new Uint8Array(data);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    setFile({ name: selected.name, data: `data:${selected.type};base64,${btoa(binary)}` });
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        date: form.date,
        classId: form.classId,
        sectionId: form.sectionId || null,
        subjectId: form.subjectId,
        setByEmployeeId: form.setBy || null,
        detail: form.detail,
        attachmentName: file?.name,
        attachmentData: file?.data,
      };
      if (editing) await api(`/learning/homework/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/learning/homework", { method: "POST", body: JSON.stringify(body) });
      setForm(emptyForm);
      setEditing(null);
      setFile(null);
      await load(filterClassId || undefined);
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the assignment");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setMenuId(null);
    if (!confirm("Are you sure to Delete?")) return;
    await api(`/learning/homework/${id}`, { method: "DELETE" });
    await load(filterClassId || undefined);
    if (editing?.id === id) {
      setEditing(null);
      setForm(emptyForm);
    }
  }

  if (isStudent) {
    return (
      <PageChrome icon="fa-light fa-book" crumbs={[{ label: isParent ? "Homework" : "Home Assignments" }]}>
        <div className="print:hidden">
          <StudentPanelHead title={isParent ? "Homework" : "Home Assignments"} hint={`Homework for ${me?.className ?? "your class"}.`} />
          {isParent ? <ChildPicker options={children} selected={me} onSelect={setMe} /> : null}
          {error || portalError ? <p className="mb-3 text-sm text-red-600">{error || portalError}</p> : null}
        </div>
        {rows.length === 0 ? (
          <div className="esk-empty">
            <div>
              <i className="fa-light fa-book" />
            </div>
            <h5>No Homework Yet</h5>
            <p>Assignments for {me?.className ?? "your class"} will show here.</p>
          </div>
        ) : (
          <article className="esk-report-doc">
            <header className="esk-letter-head">
              {institute?.logoUrl ? <img alt="" src={institute.logoUrl} /> : <i className="fa-light fa-book text-2xl text-[var(--esk-purple)]" />}
              <div>
                <h2>Homework</h2>
                <p>
                  {institute?.name ?? "School"} · {me?.name} · {me?.className}
                </p>
              </div>
            </header>
            <table className="esk-receipt-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Subject</th>
                  <th>Teacher</th>
                  <th>Assignment</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.homeworkDate}</td>
                    <td>{row.subjectName}</td>
                    <td>{row.teacherName}</td>
                    <td>
                      {row.detail}
                      {row.attachmentName ? <div className="text-xs text-[var(--esk-muted)]">{row.attachmentName}</div> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        )}
      </PageChrome>
    );
  }

  return (
    <section className="vb-page sec-page">
      <div className="aq-top">
        <h1>{view === "report" ? "Homework Report" : view === "list" ? "Homework List" : "Add Homework"}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Student</span>
          <span>|</span>
          <span>HomeWork</span>
          <span>|</span>
          <strong>{view === "report" ? "Homework Report" : view === "list" ? "Homework List" : "Add Homework"}</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        {view === "list" ? null : (
        <form className="vb-form aq-card" onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit Assignment" : "Add Assignment"}</h2>
          <Field label="Date">
            <input className={control} type="date" value={form.date} onChange={(event) => pick("date", event.target.value)} required />
          </Field>
          <label>
            <span className="vb-label">
              Class <i>*</i>
            </span>
            <select className={control} value={form.classId} onChange={(event) => pick("classId", event.target.value)} required>
              <option value="">Select Class *</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Section</span>
            <select className={control} value={form.sectionId} onChange={(event) => pick("sectionId", event.target.value)}>
              <option value="">Select Section</option>
              {sectionOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Subject <i>*</i>
            </span>
            <select className={control} value={form.subjectId} onChange={(event) => pick("subjectId", event.target.value)} required disabled={!form.classId}>
              <option value="">{form.classId ? "Select Subject *" : "Choose a class first"}</option>
              {subjects.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Set by</span>
            <select className={control} value={form.setBy} onChange={(event) => pick("setBy", event.target.value)}>
              <option value="">Admin</option>
              {teachers.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Detail <i>*</i>
            </span>
            <textarea className={control} value={form.detail} onChange={(event) => pick("detail", event.target.value)} required rows={4} />
          </label>
          <Field label="Attachment">
            <input className={control} type="file" accept=".jpg,.jpeg,.png,.gif,.webp,.pdf" onChange={(event) => void onFile(event.target.files?.[0])} />
          </Field>
          {file ? <p className="cl-section-empty">{file.name}</p> : null}
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Assignment" : "Save Assignment"}
          </button>
        </form>
        )}

        {view === "add" ? null : (
        <div className="vb-list aq-card sec-list">
          <div className="vb-list-head">
            <h2>Assignment List</h2>
            <label className="aq-quick">
              <i className="fa-solid fa-magnifying-glass" />
              <input
                value={quick}
                onChange={(event) => {
                  setQuick(event.target.value);
                  setPage(1);
                }}
                placeholder="SEARCH"
              />
            </label>
          </div>
          <label className="aq-quick" style={{ margin: "0 16px 12px" }}>
            <select
              className={control}
              value={filterClassId}
              onChange={(event) => {
                const next = event.target.value;
                setFilterClassId(next);
                setPage(1);
                void load(next || undefined).catch((err: Error) => setError(err.message));
              }}
            >
              <option value="">All classes</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Class</th>
                  <th>Section</th>
                  <th>Subject</th>
                  <th>Detail</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.homeworkDate}</td>
                      <td>{row.className}</td>
                      <td>{row.sectionName || "—"}</td>
                      <td>{row.subjectName}</td>
                      <td>{row.detail}</td>
                      <td>
                        <div className="sec-pick">
                          <button
                            className="cl-select"
                            type="button"
                            onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}
                          >
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(row);
                                  setForm({
                                    date: row.homeworkDate.slice(0, 10),
                                    classId: row.classId,
                                    sectionId: row.sectionId ?? "",
                                    subjectId: row.subjectId,
                                    setBy: row.setByEmployeeId ?? "",
                                    detail: row.detail,
                                  });
                                  setFile(null);
                                  setMenuId(null);
                                }}
                              >
                                Edit
                              </button>
                              <button type="button" onClick={() => void remove(row.id)}>
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              <strong>{Math.min(page, pages)}</strong>
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
