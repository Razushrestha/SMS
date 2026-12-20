"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { api } from "@/lib/api";
import {
  EXAM_TYPE_PAGE_SIZE,
  exportExamTypes,
  searchExamTypes,
  sortExamTypes,
  type ExamTypeRow,
  type ExamTypeSort,
} from "@/lib/exam-setup";

export default function ExamTypesPage() {
  const [rows, setRows] = useState<ExamTypeRow[]>([]);
  const [name, setName] = useState("");
  const [averagePassing, setAveragePassing] = useState(true);
  const [editing, setEditing] = useState<ExamTypeRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<ExamTypeSort>("sl");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<ExamTypeRow[]>("/learning/exam-types"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => sortExamTypes(searchExamTypes(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / EXAM_TYPE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * EXAM_TYPE_PAGE_SIZE, page * EXAM_TYPE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: ExamTypeSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: ExamTypeSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setName("");
    setAveragePassing(true);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Exam name is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: name.trim(), averagePassing });
      if (editing) await api(`/learning/exam-types/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/exam-types", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the exam type.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ExamTypeRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/learning/exam-types/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the exam type.");
    }
  }

  return (
    <ExamSection group="Examination" title="Exam Type" error={error}>
      <div className="vb-layout et-page">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Exam Type" : "Add Exam Type"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Exam Name <i>*</i>
            </span>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Exam Name *" required />
          </label>
          <fieldset className="sa-field et-radio">
            <legend>Average Passing Examination</legend>
            <label>
              <input type="radio" name="averagePassing" checked={averagePassing} onChange={() => setAveragePassing(true)} />
              Yes
            </label>
            <label>
              <input type="radio" name="averagePassing" checked={!averagePassing} onChange={() => setAveragePassing(false)} />
              No
            </label>
          </fieldset>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Exam Type"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Exam Type List</h2>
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
            <div className="et-tools">
              <div className="vb-exports">
                <button type="button" title="Copy" onClick={() => exportExamTypes(filtered, "copy", "exam-types")}>
                  <i className="fa-light fa-copy" />
                </button>
                <button type="button" title="Excel" onClick={() => exportExamTypes(filtered, "excel", "exam-types")}>
                  <i className="fa-light fa-file-excel" />
                </button>
                <button type="button" title="CSV" onClick={() => exportExamTypes(filtered, "csv", "exam-types")}>
                  <i className="fa-light fa-file-csv" />
                </button>
                <button type="button" title="PDF" onClick={() => window.print()}>
                  <i className="fa-light fa-file-pdf" />
                </button>
                <button type="button" title="Print" onClick={() => window.print()}>
                  <i className="fa-light fa-print" />
                </button>
              </div>
              <Link className="et-setup-btn" href="/admin/exams/setup">
                <i className="fa-solid fa-plus" /> Exam Setup
              </Link>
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
                  <th>{sortHead("name", "Exam Name")}</th>
                  <th>{sortHead("passing", "Is Average Passing Exam")}</th>
                  <th>{sortHead("mark", "Average Mark")}</th>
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
                    <td colSpan={5}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * EXAM_TYPE_PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.averagePassing ? "Yes" : "No"}</td>
                      <td>{row.averageMark}</td>
                      <td>
                        <div className="et-actions">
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
                                    setName(row.name);
                                    setAveragePassing(row.averagePassing);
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
                          <Link className="et-row-setup" href={`/admin/exams/setup?typeId=${row.id}`}>
                            <i className="fa-solid fa-plus" /> Exam Setup
                          </Link>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * EXAM_TYPE_PAGE_SIZE + 1} to {Math.min(page * EXAM_TYPE_PAGE_SIZE, filtered.length)} of{" "}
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
