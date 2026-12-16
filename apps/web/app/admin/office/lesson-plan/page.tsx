"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { activeStaff, LESSON_PLAN_PAGE_SIZE, lessonPlanStatusLabel, type LessonPlanRow } from "@/lib/lesson-plans";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Employee = { id: string; name: string; status: string };
type Option = { id: string; name: string };
type TopicOption = { id: string; name: string };

type SortKey = "date" | "class" | "subject" | "lesson" | "status";

const emptyForm = {
  classId: "",
  sectionId: "",
  subjectId: "",
  lessonId: "",
  planDate: "",
  lecture: "",
  topicIds: [] as string[],
};

export default function LessonPlanPage() {
  const [teachers, setTeachers] = useState<Employee[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [lessons, setLessons] = useState<Option[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [teacherId, setTeacherId] = useState("");
  const [rows, setRows] = useState<LessonPlanRow[]>([]);
  const [form, setForm] = useState({ ...emptyForm, planDate: today() });
  const [editing, setEditing] = useState<LessonPlanRow | null>(null);
  const [searched, setSearched] = useState(false);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const sectionOptions = form.classId ? sectionsForClass(classes, form.classId) : [];

  useEffect(() => {
    Promise.all([api<Employee[]>("/employees"), api<ClassOption[]>("/classes")])
      .then(([people, classRows]) => {
        setTeachers(activeStaff(people));
        setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!form.classId) {
      setSubjects([]);
      return;
    }
    api<Option[]>(`/subjects?classId=${form.classId}`)
      .then(setSubjects)
      .catch((err: Error) => setError(err.message));
  }, [form.classId]);

  useEffect(() => {
    if (!form.classId || !form.subjectId) {
      setLessons([]);
      return;
    }
    api<Option[]>(`/learning/lessons?classId=${form.classId}&subjectId=${form.subjectId}`)
      .then(setLessons)
      .catch((err: Error) => setError(err.message));
  }, [form.classId, form.subjectId]);

  useEffect(() => {
    if (!form.classId || !form.sectionId || !form.subjectId || !form.lessonId) {
      setTopics([]);
      return;
    }
    const query = new URLSearchParams({
      classId: form.classId,
      sectionId: form.sectionId,
      subjectId: form.subjectId,
      lessonId: form.lessonId,
    });
    api<TopicOption[]>(`/learning/topics?${query}`)
      .then(setTopics)
      .catch((err: Error) => setError(err.message));
  }, [form.classId, form.sectionId, form.subjectId, form.lessonId]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = (
      needle
        ? rows.filter((row) =>
            `${row.className} ${row.sectionName} ${row.subjectName} ${row.lessonName} ${row.topicNames}`.toLowerCase().includes(needle),
          )
        : rows.slice()
    ).sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "class") return `${a.className} ${a.sectionName}`.localeCompare(`${b.className} ${b.sectionName}`) * dir;
      if (sortKey === "subject") return a.subjectName.localeCompare(b.subjectName) * dir;
      if (sortKey === "lesson") return a.lessonName.localeCompare(b.lessonName) * dir;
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

  function pick<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") {
        next.sectionId = "";
        next.subjectId = "";
        next.lessonId = "";
        next.topicIds = [];
      }
      if (key === "sectionId") next.topicIds = [];
      if (key === "subjectId") {
        next.lessonId = "";
        next.topicIds = [];
      }
      if (key === "lessonId") next.topicIds = [];
      return next;
    });
  }

  function toggleTopic(id: string) {
    setForm((current) => ({
      ...current,
      topicIds: current.topicIds.includes(id) ? current.topicIds.filter((item) => item !== id) : [...current.topicIds, id],
    }));
  }

  function resetForm() {
    setEditing(null);
    setForm({ ...emptyForm, planDate: today() });
  }

  async function loadPlans(id: string) {
    setRows(await api<LessonPlanRow[]>(`/learning/lesson-plans?teacherId=${id}`));
  }

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!teacherId) {
      setError("Teacher is required");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await loadPlans(teacherId);
      setSearched(true);
      resetForm();
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load lesson plans.");
      setSearched(false);
      setRows([]);
    } finally {
      setBusy(false);
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!teacherId) {
      setError("Teacher is required");
      return;
    }
    if (!form.topicIds.length) {
      setError("Topic is required");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        teacherId,
        classId: form.classId,
        sectionId: form.sectionId,
        subjectId: form.subjectId,
        lessonId: form.lessonId,
        planDate: form.planDate,
        lecture: form.lecture.trim(),
        topicIds: form.topicIds,
      });
      if (editing) await api(`/learning/lesson-plans/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/lesson-plans", { method: "POST", body });
      await loadPlans(teacherId);
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the lesson plan.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: LessonPlanRow) {
    setEditing(row);
    setForm({
      classId: row.classId,
      sectionId: row.sectionId,
      subjectId: row.subjectId,
      lessonId: row.lessonId,
      planDate: row.planDate,
      lecture: row.lecture ?? "",
      topicIds: row.topics.map((item) => item.id),
    });
    setMenuId(null);
  }

  async function deleteItem(row: LessonPlanRow) {
    setMenuId(null);
    if (!confirm(`Delete the lesson plan for ${row.lessonName}?`)) return;
    setError("");
    try {
      await api(`/learning/lesson-plans/${row.id}`, { method: "DELETE" });
      await loadPlans(teacherId);
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the lesson plan.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Date", "Class", "Section", "Subject", "Lesson", "Topic", "Status"],
        ...filtered.map((row, index) => [
          String(index + 1),
          materialPrettyDate(row.planDate),
          row.className,
          row.sectionName,
          row.subjectName,
          row.lessonName,
          row.topicNames,
          lessonPlanStatusLabel(row.status),
        ]),
      ],
      format,
      "lesson-plan",
    );
  }

  return (
    <section className="vb-page sec-page uc-page to-page lp-page">
      <div className="aq-top">
        <h1>Lesson Plan Create</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Lesson Plan</span>
          <span>|</span>
          <strong>Lesson Plan Create</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}

      <form className="aq-card gc-card os-card to-filters" onSubmit={(event) => void onSearch(event)}>
        <h2>Select Criteria</h2>
        <div className="gc-grid lp-teacher">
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
        </div>
        <button className="esk-btn-primary gc-search" type="submit" disabled={busy}>
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <button className="os-fab" type="submit" disabled={busy} title="Search">
          <i className="fa-solid fa-magnifying-glass" />
        </button>
      </form>

      {searched ? (
        <>
          <form className="aq-card gc-card lp-form" onSubmit={(event) => void onSave(event)}>
            <h2>{editing ? "Edit Lesson Plan" : "Add Lesson Plan"}</h2>
            <div className="gc-grid">
              <label>
                <span className="vb-label">
                  Date <i>*</i>
                </span>
                <input className={control} type="date" value={form.planDate} onChange={(event) => pick("planDate", event.target.value)} required />
              </label>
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
                <select className={control} value={form.sectionId} onChange={(event) => pick("sectionId", event.target.value)} required>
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
                <select className={control} value={form.subjectId} onChange={(event) => pick("subjectId", event.target.value)} required>
                  <option value="">Select Subject *</option>
                  {subjects.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="vb-label">
                  Lesson <i>*</i>
                </span>
                <select className={control} value={form.lessonId} onChange={(event) => pick("lessonId", event.target.value)} required>
                  <option value="">Select Lesson *</option>
                  {lessons.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="vb-label">Lecture</span>
                <input className={control} value={form.lecture} onChange={(event) => pick("lecture", event.target.value)} />
              </label>
            </div>
            <fieldset className="lp-topics">
              <legend className="vb-label">Topic</legend>
              {topics.length === 0 ? (
                <p className="lp-hint">Add topics for this lesson first, then they appear here.</p>
              ) : (
                <div className="lp-topic-list">
                  {topics.map((row) => (
                    <label key={row.id}>
                      <input type="checkbox" checked={form.topicIds.includes(row.id)} onChange={() => toggleTopic(row.id)} />
                      {row.name}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            <button className="esk-btn-primary gc-search" type="submit" disabled={busy || !form.topicIds.length}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Lesson Plan"}
            </button>
          </form>

          <div className="vb-list aq-card sec-list sm-list to-list">
            <div className="sm-list-head">
              <h2>Lesson Plan</h2>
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
                      <button className="sec-sort" type="button" onClick={() => toggleSort("class")}>
                        <i className={`fa-solid fa-sort-${sortKey === "class" && sortDir === "asc" ? "up" : "down"}`} /> Class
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
                    <th>Topic</th>
                    <th>
                      <button className="sec-sort" type="button" onClick={() => toggleSort("status")}>
                        <i className={`fa-solid fa-sort-${sortKey === "status" && sortDir === "asc" ? "up" : "down"}`} /> Status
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
                      <td colSpan={7}>&nbsp;</td>
                    </tr>
                  ) : (
                    visible.map((row) => (
                      <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                        <td>{materialPrettyDate(row.planDate)}</td>
                        <td>
                          {row.className} ({row.sectionName})
                        </td>
                        <td>{row.subjectName}</td>
                        <td>{row.lessonName}</td>
                        <td>{row.topicNames}</td>
                        <td>{lessonPlanStatusLabel(row.status)}</td>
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
        </>
      ) : null}
    </section>
  );
}
