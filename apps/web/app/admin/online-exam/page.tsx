"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, withCurrentSection, type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  ONLINE_EXAM_PAGE_SIZE,
  classSectionLabel,
  durationLabel,
  emptyOnlineExam,
  exportOnlineExams,
  formFromOnlineExam,
  onlineExamBody,
  percentLabel,
  searchOnlineExams,
  sortOnlineExams,
  type OnlineExamForm,
  type OnlineExamRow,
  type OnlineExamSort,
} from "@/lib/online-exam";

type Subject = { id: string; name: string };

export default function OnlineExamPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [rows, setRows] = useState<OnlineExamRow[]>([]);
  const [form, setForm] = useState(emptyOnlineExam());
  const [editing, setEditing] = useState<OnlineExamRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<OnlineExamSort>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [classRows, examRows] = await Promise.all([
      api<ClassOption[]>("/classes"),
      api<OnlineExamRow[]>("/learning/online-exams"),
    ]);
    setClasses(classRows);
    setRows(examRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!form.classId) {
      setSubjects([]);
      return;
    }
    api<Subject[]>(`/subjects?classId=${encodeURIComponent(form.classId)}`)
      .then(setSubjects)
      .catch((err: Error) => setError(err.message));
  }, [form.classId]);

  const sectionOptions = useMemo(
    () => withCurrentSection(sectionsForClass(classes, form.classId), form.sectionId, editing?.sectionName),
    [classes, form.classId, form.sectionId, editing],
  );
  const filtered = useMemo(() => sortOnlineExams(searchOnlineExams(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / ONLINE_EXAM_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * ONLINE_EXAM_PAGE_SIZE, page * ONLINE_EXAM_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: OnlineExamSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: OnlineExamSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setForm(emptyOnlineExam());
  }

  function setField<K extends keyof OnlineExamForm>(key: K, value: OnlineExamForm[K]) {
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === "classId" ? { sectionId: "", subjectId: "" } : {}),
    }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.title.trim() || !form.classId || !form.subjectId || !form.sectionId || !form.examDate || !form.endDate || !form.startTime || !form.endTime || !form.minimumPercentage || !form.instruction.trim()) {
      setError("Exam title, class, subject, section, dates, times, minimum percentage, and instruction are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify(onlineExamBody(form));
      if (editing) await api(`/learning/online-exams/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/online-exams", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the online exam.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: OnlineExamRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/learning/online-exams/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the online exam.");
    }
  }

  return (
    <ExamSection group="Online Exam" title="Online Exam" error={error}>
      <div className="vb-layout et-page mg-page qg-page oe-page">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Online Exam" : "Add Online Exam"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Exam Title <i>*</i>
            </span>
            <input value={form.title} onChange={(event) => setField("title", event.target.value)} placeholder="Exam Title *" required />
          </label>
          <label className="sa-field">
            <span>
              Class <i>*</i>
            </span>
            <select value={form.classId} onChange={(event) => setField("classId", event.target.value)} required>
              <option value="">Select Class *</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Subject <i>*</i>
            </span>
            <select value={form.subjectId} onChange={(event) => setField("subjectId", event.target.value)} disabled={!form.classId} required>
              <option value="">Select Subjects *</option>
              {subjects.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Section <i>*</i>
            </span>
            <select value={form.sectionId} onChange={(event) => setField("sectionId", event.target.value)} disabled={!form.classId} required>
              <option value="">Select</option>
              {sectionOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Date <i>*</i>
            </span>
            <input type="date" value={form.examDate} onChange={(event) => setField("examDate", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              End Date <i>*</i>
            </span>
            <input type="date" value={form.endDate} onChange={(event) => setField("endDate", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Start Time <i>*</i>
            </span>
            <input type="time" value={form.startTime} onChange={(event) => setField("startTime", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              End Time <i>*</i>
            </span>
            <input type="time" value={form.endTime} onChange={(event) => setField("endTime", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Minimum Percentage <i>*</i>
            </span>
            <input type="number" min={0} max={100} step="0.01" value={form.minimumPercentage} onChange={(event) => setField("minimumPercentage", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Instruction <i>*</i>
            </span>
            <textarea rows={4} value={form.instruction} onChange={(event) => setField("instruction", event.target.value)} required />
          </label>
          <label className="oe-auto">
            <input type="checkbox" checked={form.autoMarkRegister} onChange={(event) => setField("autoMarkRegister", event.target.checked)} />
            <span>
              Auto Mark Register
              <small>Only For Multiple</small>
            </span>
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "SAVE ONLINE EXAM"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Online Exam List</h2>
            <label className="aq-quick">
              <i className="fa-solid fa-magnifying-glass" />
              <input
                value={quick}
                onChange={(event) => {
                  setQuick(event.target.value);
                  setPage(1);
                }}
                placeholder="QUICK SEARCH"
              />
            </label>
            <div className="vb-exports">
              <button type="button" title="Copy" onClick={() => exportOnlineExams(filtered, "copy", "online-exams")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
              </button>
              <button type="button" title="Excel" onClick={() => exportOnlineExams(filtered, "excel", "online-exams")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportOnlineExams(filtered, "csv", "online-exams")}>
                <i className="fa-light fa-file-csv" />
              </button>
              <button type="button" title="PDF" onClick={() => window.print()}>
                <i className="fa-light fa-file-pdf" />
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
                  <th>{sortHead("title", "Title")}</th>
                  <th>{sortHead("class", "Class (Section)")}</th>
                  <th>{sortHead("subject", "Subject")}</th>
                  <th>{sortHead("date", "Exam Date")}</th>
                  <th>{sortHead("duration", "Duration")}</th>
                  <th>{sortHead("percent", "Minimum Percentage")}</th>
                  <th>{sortHead("status", "Status")}</th>
                  <th>
                    <span className="sec-sort">Action</span>
                  </th>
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
                      <td>{row.name}</td>
                      <td>{classSectionLabel(row.className, row.sectionName)}</td>
                      <td>{row.subjectName}</td>
                      <td>{row.examDate || "-"}</td>
                      <td>{durationLabel(row.durationMinutes)}</td>
                      <td>{percentLabel(row.minimumPercentage)}</td>
                      <td>
                        <span className={`oe-status is-${row.status.toLowerCase()}`}>{row.status}</span>
                      </td>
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
                                  setForm(formFromOnlineExam(row));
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * ONLINE_EXAM_PAGE_SIZE + 1} to {Math.min(page * ONLINE_EXAM_PAGE_SIZE, filtered.length)} of{" "}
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
