"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { sectionsForClass, type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  EVALUATION_PAGE_SIZE,
  EVALUATION_SUBMITTERS,
  evaluationClassLabel,
  evaluationStatusLabel,
  evaluationSubmitterLabel,
  exportEvaluations,
  searchEvaluations,
  sortEvaluations,
  type TeacherEvaluationRow,
  type TeacherEvaluationSort,
} from "@/lib/teacher-evaluations";

type SubjectOpt = { id: string; name: string };
type TeacherOpt = { id: string; name: string; staffRole: string; status: string };

export function EvaluationReport({
  title,
  status,
  exportName,
  layout = "class",
}: {
  title: string;
  status?: "approved" | "pending";
  exportName: string;
  layout?: "class" | "teacher";
}) {
  const teacherWise = layout === "teacher";
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOpt[]>([]);
  const [teachers, setTeachers] = useState<TeacherOpt[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [submittedBy, setSubmittedBy] = useState("");
  const [rows, setRows] = useState<TeacherEvaluationRow[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<TeacherEvaluationSort>("staffCode");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const sections = useMemo(() => sectionsForClass(classes, classId), [classes, classId]);

  useEffect(() => {
    const people = api<TeacherOpt[]>("/employees").then((rows) => {
      setTeachers(rows.filter((row) => row.status === "active" && row.staffRole === "teacher"));
    });
    const rooms = teacherWise
      ? Promise.resolve()
      : api<ClassOption[]>("/classes").then(setClasses);
    Promise.all([people, rooms]).catch((err: Error) => setError(err.message));
  }, [teacherWise]);

  useEffect(() => {
    if (!classId) {
      setSubjects([]);
      return;
    }
    api<SubjectOpt[]>(`/subjects?classId=${encodeURIComponent(classId)}`)
      .then(setSubjects)
      .catch((err: Error) => setError(err.message));
  }, [classId]);

  const filtered = useMemo(
    () => sortEvaluations(searchEvaluations(rows, quick), sortKey, sortDir),
    [rows, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / EVALUATION_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * EVALUATION_PAGE_SIZE, page * EVALUATION_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: TeacherEvaluationSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: TeacherEvaluationSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!teacherWise && !classId) {
      setError("Class is required.");
      return;
    }
    setBusy(true);
    setError("");
    setMenuId(null);
    try {
      const query = new URLSearchParams();
      if (status) query.set("status", status);
      if (!teacherWise && classId) query.set("classId", classId);
      if (!teacherWise && subjectId) query.set("subjectId", subjectId);
      if (!teacherWise && sectionId) query.set("sectionId", sectionId);
      if (teacherId) query.set("teacherId", teacherId);
      if (submittedBy) query.set("submittedBy", submittedBy);
      setRows(await api<TeacherEvaluationRow[]>(`/hr/evaluations?${query.toString()}`));
      setPage(1);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Could not load evaluations.");
    } finally {
      setBusy(false);
    }
  }

  async function approve(row: TeacherEvaluationRow) {
    setMenuId(null);
    try {
      await api(`/hr/evaluations/${row.id}`, { method: "PATCH", body: JSON.stringify({ status: "approved" }) });
      setRows((current) =>
        status === "pending"
          ? current.filter((item) => item.id !== row.id)
          : current.map((item) => (item.id === row.id ? { ...item, status: "approved" } : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve the evaluation.");
    }
  }

  async function remove(row: TeacherEvaluationRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/hr/evaluations/${row.id}`, { method: "DELETE" });
      setRows((current) => current.filter((item) => item.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the evaluation.");
    }
  }

  return (
    <section className="ms-page att-page satt-page tev-page">
      <div className="aq-top print:hidden">
        <h1>{title}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Teacher Evaluation</span>
          <span>|</span>
          <strong>{title}</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}

      <form className="sa-card ms-criteria hw-criteria satt-criteria tev-criteria print:hidden" onSubmit={(event) => void search(event)}>
        <div className="sa-toolbar">
          <h2>{title}</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className={`tev-filters${teacherWise ? " tev-teacher" : ""}`}>
          {teacherWise ? null : (
            <>
              <label className="sa-field">
                <span>
                  Class <i>*</i>
                </span>
                <select
                  value={classId}
                  onChange={(event) => {
                    setClassId(event.target.value);
                    setSubjectId("");
                    setSectionId("");
                  }}
                  required
                >
                  <option value="">Select Class *</option>
                  {classes.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sa-field">
                <span>Subject</span>
                <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} disabled={!classId}>
                  <option value="">Select Subject</option>
                  {subjects.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sa-field">
                <span>Section</span>
                <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} disabled={!classId}>
                  <option value="">Select</option>
                  {sections.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label className="sa-field">
            <span>Teacher</span>
            <select value={teacherId} onChange={(event) => setTeacherId(event.target.value)}>
              <option value="">Select Teacher</option>
              {teachers.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Submitted By</span>
            <select value={submittedBy} onChange={(event) => setSubmittedBy(event.target.value)}>
              <option value="">Select Submitted By</option>
              {EVALUATION_SUBMITTERS.map((row) => (
                <option key={row.value} value={row.value}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      <div className="vb-list aq-card sec-list sm-list ms-list tev-list">
        <div className="sm-list-head print:hidden">
          <h2 className="sr-only">{title}</h2>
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
            <button type="button" title="Copy" onClick={() => exportEvaluations(filtered, "copy", exportName)}>
              <i className="fa-light fa-copy" />
            </button>
            <button type="button" title="Excel" onClick={() => exportEvaluations(filtered, "excel", exportName)}>
              <i className="fa-light fa-file-excel" />
            </button>
            <button type="button" title="CSV" onClick={() => exportEvaluations(filtered, "csv", exportName)}>
              <i className="fa-light fa-file-csv" />
            </button>
            <button type="button" title="Print" onClick={() => window.print()}>
              <i className="fa-light fa-print" />
            </button>
            <button type="button" title="PDF" onClick={() => window.print()}>
              <i className="fa-light fa-file-pdf" />
            </button>
          </div>
        </div>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>{sortHead("staffCode", "Staff Id")}</th>
                <th>{sortHead("teacherName", "Teacher Name")}</th>
                <th>{sortHead("submittedBy", "Submitted By")}</th>
                <th>{sortHead("className", "Class(Section)")}</th>
                <th>{sortHead("rating", "Rating")}</th>
                <th>{sortHead("comment", "Comment")}</th>
                <th>{sortHead("status", "Status")}</th>
                <th>{sortHead("action", "Actions")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8}>No Data Available In Table</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.staffCode}</td>
                    <td>{row.teacherName}</td>
                    <td>{evaluationSubmitterLabel(row.submittedBy)}</td>
                    <td>{evaluationClassLabel(row)}</td>
                    <td>{row.rating}</td>
                    <td>{row.comment}</td>
                    <td>{evaluationStatusLabel(row.status)}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          SELECT <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button
                              type="button"
                              onClick={() => {
                                setMenuId(null);
                                window.alert(row.comment || "No comment.");
                              }}
                            >
                              View
                            </button>
                            {row.status === "pending" ? (
                              <button type="button" onClick={() => void approve(row)}>
                                Approve
                              </button>
                            ) : null}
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
        <div className="aq-pager print:hidden">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * EVALUATION_PAGE_SIZE + 1} to {Math.min(page * EVALUATION_PAGE_SIZE, filtered.length)} of{" "}
            {filtered.length} entries
          </span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
              ‹
            </button>
            {filtered.length === 0 ? null : (
              Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
                <button className={n === page ? "is-on" : undefined} key={n} type="button" onClick={() => setPage(n)}>
                  {n}
                </button>
              ))
            )}
            <button type="button" disabled={page >= pages || filtered.length === 0} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
