"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { activeStaff, LESSON_PLAN_PAGE_SIZE, lessonPlanStatusLabel, type LessonPlanRow } from "@/lib/lesson-plans";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Employee = { id: string; name: string; status: string };
type Option = { id: string; name: string };

type SortKey = "date" | "lesson" | "topic" | "lecture" | "status";

export default function LessonPlanOverviewPage() {
  const [teachers, setTeachers] = useState<Employee[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [teacherId, setTeacherId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [rows, setRows] = useState<LessonPlanRow[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const sectionOptions = classId ? sectionsForClass(classes, classId) : [];

  useEffect(() => {
    Promise.all([api<Employee[]>("/employees"), api<ClassOption[]>("/classes")])
      .then(([people, classRows]) => {
        setTeachers(activeStaff(people));
        setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!classId) {
      setSubjects([]);
      return;
    }
    api<Option[]>(`/subjects?classId=${classId}`)
      .then(setSubjects)
      .catch((err: Error) => setError(err.message));
  }, [classId]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = (
      needle
        ? rows.filter((row) =>
            `${row.lessonName} ${row.topicNames} ${row.lecture ?? ""} ${lessonPlanStatusLabel(row.status)}`.toLowerCase().includes(needle),
          )
        : rows.slice()
    ).sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "lesson") return a.lessonName.localeCompare(b.lessonName) * dir;
      if (sortKey === "topic") return a.topicNames.localeCompare(b.topicNames) * dir;
      if (sortKey === "lecture") return (a.lecture ?? "").localeCompare(b.lecture ?? "") * dir;
      if (sortKey === "status") return lessonPlanStatusLabel(a.status).localeCompare(lessonPlanStatusLabel(b.status)) * dir;
      return a.planDate.localeCompare(b.planDate) * dir;
    });
    return list;
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / LESSON_PLAN_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LESSON_PLAN_PAGE_SIZE, page * LESSON_PLAN_PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "date" ? "desc" : "asc");
    }
  }

  function pickClass(value: string) {
    setClassId(value);
    setSectionId("");
    setSubjectId("");
    setRows([]);
    setPage(1);
  }

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!teacherId) {
      setError("Teacher is required");
      return;
    }
    if (!classId) {
      setError("Class is required");
      return;
    }
    if (!sectionId) {
      setError("Section is required");
      return;
    }
    if (!subjectId) {
      setError("Subject is required");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const query = new URLSearchParams({ teacherId, classId, sectionId, subjectId });
      setRows(await api<LessonPlanRow[]>(`/learning/lesson-plans?${query}`));
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load lesson plans.");
      setRows([]);
    } finally {
      setBusy(false);
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Date", "Class", "Section", "Subject", "Lesson", "Topic", "Lecture", "Status"],
        ...filtered.map((row, index) => [
          String(index + 1),
          materialPrettyDate(row.planDate),
          row.className,
          row.sectionName,
          row.subjectName,
          row.lessonName,
          row.topicNames,
          row.lecture ?? "",
          lessonPlanStatusLabel(row.status),
        ]),
      ],
      format,
      "lesson-plan-overview",
    );
  }

  const emptyText = busy ? "Processing..." : "No Data Available In Table";

  return (
    <section className="vb-page sec-page uc-page to-page lp-page lpo-page">
      <div className="aq-top">
        <h1>Lesson Plan Overview</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Lesson</span>
          <span>|</span>
          <strong>Lesson Plan Overview</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}

      <form className="aq-card gc-card os-card to-filters" onSubmit={(event) => void onSearch(event)}>
        <div className="gc-grid lpo-filters">
          <label>
            <span className="vb-label">
              Teacher <i>*</i>
            </span>
            <select className={control} value={teacherId} onChange={(event) => setTeacherId(event.target.value)} required>
              <option value="">Select Teacher *</option>
              {teachers.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Class <i>*</i>
            </span>
            <select className={control} value={classId} onChange={(event) => pickClass(event.target.value)} required>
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
            <select className={control} value={sectionId} onChange={(event) => setSectionId(event.target.value)} required>
              <option value="">Select Section *</option>
              {sectionOptions.map((row: SectionOption) => (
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
              <option value="">Select Subject *</option>
              {subjects.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="esk-btn-primary gc-search" type="submit" disabled={busy}>
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <button className="os-fab" type="submit" disabled={busy} title="Search">
          <i className="fa-solid fa-magnifying-glass" />
        </button>
      </form>

      <div className="vb-list aq-card sec-list sm-list to-list">
        <div className="sm-list-head">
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
                  <button className="sec-sort" type="button" onClick={() => toggleSort("date")}>
                    <i className={`fa-solid fa-sort-${sortKey === "date" && sortDir === "asc" ? "up" : "down"}`} /> Date
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("lesson")}>
                    <i className={`fa-solid fa-sort-${sortKey === "lesson" && sortDir === "asc" ? "up" : "down"}`} /> Lesson
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("topic")}>
                    <i className={`fa-solid fa-sort-${sortKey === "topic" && sortDir === "asc" ? "up" : "down"}`} /> Topic
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("lecture")}>
                    <i className={`fa-solid fa-sort-${sortKey === "lecture" && sortDir === "asc" ? "up" : "down"}`} /> Lecture
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("status")}>
                    <i className={`fa-solid fa-sort-${sortKey === "status" && sortDir === "asc" ? "up" : "down"}`} /> Status
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={5}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.id}>
                    <td>{materialPrettyDate(row.planDate)}</td>
                    <td>{row.lessonName}</td>
                    <td>{row.topicNames}</td>
                    <td>{row.lecture ?? ""}</td>
                    <td>{lessonPlanStatusLabel(row.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {visible.length === 0 ? <p className="sm-empty-msg">{emptyText}</p> : null}
        </div>
        <div className="aq-pager">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * LESSON_PLAN_PAGE_SIZE + 1} to {Math.min(page * LESSON_PLAN_PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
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
    </section>
  );
}
