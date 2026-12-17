"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass } from "@/lib/academics";
import { api } from "@/lib/api";

type Employee = { id: string; name: string; status: string };
type Section = { id: string; name: string };
type ClassRow = { id: string; name: string; sections: Section[] };
type Assignment = {
  id: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  teacherId: string;
  teacherName: string;
};
type SortKey = "className" | "sectionName" | "teacherName";

const PAGE_SIZE = 10;
const emptyForm = { classId: "", sectionId: "", teacherId: "" };

export default function AssignClassTeacherPage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [teachers, setTeachers] = useState<Employee[]>([]);
  const [rows, setRows] = useState<Assignment[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("className");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [classRows, sectionRows, people, list] = await Promise.all([
      api<ClassRow[]>("/classes"),
      api<Section[]>("/sections"),
      api<Employee[]>("/employees"),
      api<Assignment[]>("/class-teachers"),
    ]);
    setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
    setSections(sectionRows);
    setTeachers(people.filter((person) => person.status !== "inactive"));
    setRows(list);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const sectionOptions = sectionsForClass(classes, form.classId, sections);
  const teacherHomeroom = useMemo(() => {
    const map = new Map<string, Assignment>();
    for (const row of rows) {
      if (editing?.id === row.id) continue;
      map.set(row.teacherId, row);
    }
    return map;
  }, [rows, editing]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter(
          (row) =>
            row.className.toLowerCase().includes(needle) ||
            row.sectionName.toLowerCase().includes(needle) ||
            row.teacherName.toLowerCase().includes(needle),
        )
      : rows.slice();
    list.sort((left, right) => left[sortKey].localeCompare(right[sortKey], undefined, { numeric: true }) * (sortDir === "asc" ? 1 : -1));
    return list;
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function pick<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") next.sectionId = "";
      return next;
    });
  }

  function resetForm() {
    setEditing(null);
    setForm(emptyForm);
  }

  async function onSave(event?: FormEvent) {
    event?.preventDefault();
    if (!form.classId || !form.sectionId || !form.teacherId) {
      setError("Class, section, and teacher are required.");
      return;
    }
    const taken = teacherHomeroom.get(form.teacherId);
    if (taken && (taken.classId !== form.classId || taken.sectionId !== form.sectionId)) {
      const teacherName = teachers.find((person) => person.id === form.teacherId)?.name || "This teacher";
      setError(
        `${teacherName} has already been assigned as class teacher for ${taken.className} ${taken.sectionName.trim()}. Choose another teacher.`,
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify(form);
      if (editing) await api(`/class-teachers/${editing.id}`, { method: "PATCH", body });
      else await api("/class-teachers", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the class teacher.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Assignment) {
    setEditing(row);
    setForm({ classId: row.classId, sectionId: row.sectionId, teacherId: row.teacherId });
    setMenuId(null);
  }

  async function deleteItem(row: Assignment) {
    setMenuId(null);
    if (!confirm(`Remove class teacher from ${row.className} ${row.sectionName}?`)) return;
    setError("");
    try {
      await api(`/class-teachers/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the class teacher.");
    }
  }

  function exportRows(kind: "copy" | "excel" | "csv") {
    const lines = [
      ["Class", "Section", "Teacher"],
      ...filtered.map((row) => [row.className, row.sectionName, row.teacherName]),
    ];
    if (kind === "copy") {
      void navigator.clipboard.writeText(lines.map((line) => line.join("\t")).join("\n"));
      return;
    }
    const csv = lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" }));
    link.download = `class-teachers.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  return (
    <section className="vb-page sec-page">
      <div className="aq-top">
        <h1>Assign Class Teacher</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Assign Class Teacher</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit Class Teacher" : "Assign Class Teacher"}</h2>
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
            <span className="vb-label">
              Section <i>*</i>
            </span>
            <select
              className={control}
              value={form.sectionId}
              onChange={(event) => pick("sectionId", event.target.value)}
              disabled={!form.classId}
              required
            >
              <option value="">{form.classId ? "Select Section *" : "Select Class first"}</option>
              {sectionOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="cl-sections">
            <legend className="vb-label">
              Teacher <i>*</i>
            </legend>
            {teachers.length === 0 ? (
              <p className="cl-section-empty">Add an employee first.</p>
            ) : (
              <div className="vb-radios ct-teachers">
                {teachers.map((person) => {
                  const taken = teacherHomeroom.get(person.id);
                  return (
                    <label key={person.id} className={taken ? "ct-taken" : undefined}>
                      <input
                        type="radio"
                        name="teacher"
                        checked={form.teacherId === person.id}
                        onChange={() => pick("teacherId", person.id)}
                        required
                      />
                      <span>
                        {person.name}
                        {taken ? (
                          <small>
                            {" "}
                            (class teacher of {taken.className} {taken.sectionName.trim()})
                          </small>
                        ) : null}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy || teachers.length === 0}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Class Teacher" : "Save Class Teacher"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list">
          <div className="vb-list-head">
            <h2>Class Teacher List</h2>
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
            <div className="vb-exports">
              <button type="button" title="Copy" onClick={() => exportRows("copy")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportRows("excel")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportRows("csv")}>
                <i className="fa-light fa-file-csv" />
              </button>
              <button type="button" title="PDF" onClick={() => window.print()}>
                <i className="fa-light fa-file-pdf" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
              </button>
            </div>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("className")}>
                      <i className={`fa-solid fa-sort-${sortKey === "className" && sortDir === "desc" ? "up" : "down"}`} /> Class
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("sectionName")}>
                      <i className={`fa-solid fa-sort-${sortKey === "sectionName" && sortDir === "desc" ? "up" : "down"}`} /> Section
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("teacherName")}>
                      <i className={`fa-solid fa-sort-${sortKey === "teacherName" && sortDir === "desc" ? "up" : "down"}`} /> Teacher
                    </button>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Action
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.className}</td>
                      <td>{row.sectionName}</td>
                      <td>{row.teacherName}</td>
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
                              <button type="button" onClick={() => editItem(row)}>
                                Edit
                              </button>
                              <button type="button" onClick={() => void deleteItem(row)}>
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
          <button className="os-fab" type="button" onClick={() => void onSave()} disabled={busy} title="Save">
            <i className="fa-solid fa-floppy-disk" />
          </button>
        </div>
      </div>
    </section>
  );
}
