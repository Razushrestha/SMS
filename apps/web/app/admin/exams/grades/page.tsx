"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { api } from "@/lib/api";
import {
  EXAM_GRADE_PAGE_SIZE,
  exportExamGrades,
  formatMark,
  gpaRange,
  percentRange,
  searchExamGrades,
  sortExamGrades,
  type ExamGradeRow,
  type ExamGradeSort,
} from "@/lib/exam-grade";

const empty = { name: "", gpa: "", percentFrom: "", percentTo: "", gpaFrom: "", gpaTo: "", description: "" };

export default function MarksGradePage() {
  const [rows, setRows] = useState<ExamGradeRow[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<ExamGradeRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<ExamGradeSort>("sl");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<ExamGradeRow[]>("/learning/exam-grades"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => sortExamGrades(searchExamGrades(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / EXAM_GRADE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * EXAM_GRADE_PAGE_SIZE, page * EXAM_GRADE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: ExamGradeSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: ExamGradeSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setForm(empty);
  }

  function setField(key: keyof typeof empty, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Grade name is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        gpa: form.gpa,
        percentFrom: form.percentFrom,
        percentTo: form.percentTo,
        gpaFrom: form.gpaFrom,
        gpaTo: form.gpaTo,
        description: form.description,
      });
      if (editing) await api(`/learning/exam-grades/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/exam-grades", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the grade.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ExamGradeRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/learning/exam-grades/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the grade.");
    }
  }

  return (
    <ExamSection group="Examination" title="Marks Grade" error={error}>
      <div className="vb-layout et-page mg-page">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Grade" : "Add Grade"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Grade Name <i>*</i>
            </span>
            <input value={form.name} onChange={(event) => setField("name", event.target.value)} placeholder="Grade Name *" required />
          </label>
          <label className="sa-field">
            <span>
              GPA <i>*</i>
            </span>
            <input inputMode="decimal" min="0" onChange={(event) => setField("gpa", event.target.value)} placeholder="GPA *" required step="0.01" type="number" value={form.gpa} />
          </label>
          <label className="sa-field">
            <span>
              Percent From <i>*</i>
            </span>
            <input inputMode="decimal" max="100" min="0" onChange={(event) => setField("percentFrom", event.target.value)} placeholder="Percent From *" required step="0.01" type="number" value={form.percentFrom} />
          </label>
          <label className="sa-field">
            <span>
              Percent To <i>*</i>
            </span>
            <input inputMode="decimal" max="100" min="0" onChange={(event) => setField("percentTo", event.target.value)} placeholder="Percent To *" required step="0.01" type="number" value={form.percentTo} />
          </label>
          <label className="sa-field">
            <span>
              GPA From <i>*</i>
            </span>
            <input inputMode="decimal" min="0" onChange={(event) => setField("gpaFrom", event.target.value)} placeholder="GPA From *" required step="0.01" type="number" value={form.gpaFrom} />
          </label>
          <label className="sa-field">
            <span>
              GPA To <i>*</i>
            </span>
            <input inputMode="decimal" min="0" onChange={(event) => setField("gpaTo", event.target.value)} placeholder="GPA To *" required step="0.01" type="number" value={form.gpaTo} />
          </label>
          <label className="sa-field">
            <span>Description</span>
            <textarea onChange={(event) => setField("description", event.target.value)} placeholder="Description" rows={5} value={form.description} />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Grade"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Grade List</h2>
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
              <button type="button" title="Copy" onClick={() => exportExamGrades(filtered, "copy", "marks-grades")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportExamGrades(filtered, "excel", "marks-grades")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportExamGrades(filtered, "csv", "marks-grades")}>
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
          <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>{sortHead("sl", "SL")}</th>
                  <th>{sortHead("name", "Grade")}</th>
                  <th>{sortHead("gpa", "GPA")}</th>
                  <th>{sortHead("percent", "Percent (From-To)")}</th>
                  <th>{sortHead("gpaRange", "GPA (From-To)")}</th>
                  <th>
                    <span className="sec-sort">
                      Action <i className="fa-solid fa-sort" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * EXAM_GRADE_PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{formatMark(row.gpa)}</td>
                      <td>{percentRange(row)}</td>
                      <td>{gpaRange(row)}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(row);
                                  setForm({
                                    name: row.name,
                                    gpa: formatMark(row.gpa),
                                    percentFrom: formatMark(row.percentFrom),
                                    percentTo: formatMark(row.percentTo),
                                    gpaFrom: formatMark(row.gpaFrom),
                                    gpaTo: formatMark(row.gpaTo),
                                    description: row.description,
                                  });
                                  setMenuId(null);
                                }}
                              >
                                Edit
                              </button>
                              <button type="button" onClick={() => void remove(row)}>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * EXAM_GRADE_PAGE_SIZE + 1} to {Math.min(page * EXAM_GRADE_PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
                <button className={n === page ? "is-on" : undefined} key={n} type="button" onClick={() => setPage(n)}>
                  {n}
                </button>
              ))}
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </ExamSection>
  );
}
