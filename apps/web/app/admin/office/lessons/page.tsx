"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { materialCsv } from "@/lib/study-materials";

type SubjectOption = { id: string; name: string };
type LessonRow = {
  id: string;
  name: string;
  classId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  subjectId: string;
  subjectName: string;
};

type SortKey = "class" | "section" | "subject" | "lesson";
const PAGE_SIZE = 10;

export default function LessonsPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [rows, setRows] = useState<LessonRow[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [titles, setTitles] = useState([""]);
  const [editing, setEditing] = useState<LessonRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("class");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    setRows(await api<LessonRow[]>("/learning/lessons"));
  }

  useEffect(() => {
    Promise.all([api<ClassOption[]>("/classes"), load()])
      .then(([classRows]) => setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] }))))
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!classId) {
      setSubjects([]);
      return;
    }
    api<SubjectOption[]>(`/subjects?classId=${classId}`)
      .then(setSubjects)
      .catch((err: Error) => setError(err.message));
  }, [classId]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = (
      needle
        ? rows.filter((row) =>
            `${row.className} ${row.sectionName ?? ""} ${row.subjectName} ${row.name}`.toLowerCase().includes(needle),
          )
        : rows.slice()
    ).sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "section") return (a.sectionName ?? "").localeCompare(b.sectionName ?? "") * dir;
      if (sortKey === "subject") return a.subjectName.localeCompare(b.subjectName) * dir;
      if (sortKey === "lesson") return a.name.localeCompare(b.name) * dir;
      return `${a.className} ${a.name}`.localeCompare(`${b.className} ${b.name}`) * dir;
    });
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

  function resetForm() {
    setEditing(null);
    setClassId("");
    setSubjectId("");
    setTitles([""]);
  }

  function addTitle() {
    setTitles((current) => [...current, ""]);
  }

  function setTitle(index: number, value: string) {
    setTitles((current) => current.map((item, i) => (i === index ? value : item)));
  }

  function removeTitle(index: number) {
    setTitles((current) => (current.length === 1 ? [""] : current.filter((_, i) => i !== index)));
  }

  function pickClass(value: string) {
    setClassId(value);
    setSubjectId("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const names = titles.map((item) => item.trim()).filter(Boolean);
    if (!classId) {
      setError("Class is required");
      return;
    }
    if (!subjectId) {
      setError("Subject is required");
      return;
    }
    if (!names.length) {
      setError("Lesson name is required");
      return;
    }
    if (names.some((name) => !isSchoolTitle(name))) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (editing) {
        await api(`/learning/lessons/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({ classId, subjectId, name: names[0] }),
        });
      } else {
        await api("/learning/lessons", { method: "POST", body: JSON.stringify({ classId, subjectId, names }) });
      }
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the lesson.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: LessonRow) {
    setEditing(row);
    setClassId(row.classId);
    setSubjectId(row.subjectId);
    setTitles([row.name]);
    setMenuId(null);
  }

  async function deleteItem(row: LessonRow) {
    setMenuId(null);
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/learning/lessons/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the lesson.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Class", "Section", "Subject", "Lesson"],
        ...filtered.map((row, index) => [String(index + 1), row.className, row.sectionName ?? "", row.subjectName, row.name]),
      ],
      format,
      "lessons",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page">
      <div className="aq-top">
        <h1>Add Lesson</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <strong>Lesson</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="ls-side" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card">
            <h2>Add Lesson</h2>
            <label>
              <span className="vb-label">
                Class <i>*</i>
              </span>
              <select className={control} value={classId} onChange={(event) => pickClass(event.target.value)} required>
                <option value="">Select Class</option>
                {classes.map((row) => (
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
              <select className={control} value={subjectId} onChange={(event) => setSubjectId(event.target.value)} required>
                <option value="">Select Subjects *</option>
                {subjects.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="vb-form aq-card">
            <div className="ls-name-head">
              <h2>Add Lesson Name</h2>
              {editing ? null : (
                <button className="ls-plus" type="button" onClick={addTitle} aria-label="Add lesson name">
                  <i className="fa-solid fa-plus" />
                </button>
              )}
            </div>
            {titles.map((title, index) => (
              <label className="ls-title-row" key={index}>
                <span className="vb-label">Title</span>
                <div>
                  <input className={control} value={title} onChange={(event) => setTitle(index, event.target.value)} />
                  <button className="ls-trash" type="button" onClick={() => removeTitle(index)} aria-label="Remove lesson name">
                    <i className="fa-solid fa-trash" />
                  </button>
                </div>
              </label>
            ))}
          </div>

          <div className="aq-card ls-save-card">
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Lesson"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list">
          <div className="sm-list-head">
            <h2>Lesson List</h2>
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
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> SL
                    </span>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("class")}>
                      <i className={`fa-solid fa-sort-${sortKey === "class" && sortDir === "asc" ? "up" : "down"}`} /> Class
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("section")}>
                      <i className={`fa-solid fa-sort-${sortKey === "section" && sortDir === "asc" ? "up" : "down"}`} /> Section
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("subject")}>
                      <i className={`fa-solid fa-sort-${sortKey === "subject" && sortDir === "asc" ? "up" : "down"}`} /> Subject
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("lesson")}>
                      <i className={`fa-solid fa-sort-${sortKey === "lesson" && sortDir === "asc" ? "up" : "down"}`} /> Lesson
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
                    <td colSpan={6}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                      <td>{row.className}</td>
                      <td>{row.sectionName || ""}</td>
                      <td>{row.subjectName}</td>
                      <td>{row.name}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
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
            {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
              entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {filtered.length === 0 ? null : <strong>{Math.min(page, pages)}</strong>}
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
