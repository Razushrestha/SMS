"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, withCurrentSection, type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  QUESTION_BANK_PAGE_SIZE,
  QUESTION_TYPES,
  classSectionLabel,
  exportQuestionBank,
  searchQuestionBank,
  sortQuestionBank,
  type QuestionBankRow,
  type QuestionBankSort,
} from "@/lib/question-bank";

type Group = { id: string; name: string };

const empty = { groupId: "", classId: "", sectionId: "", questionType: "", question: "", marks: "" };

export default function QuestionBankPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [rows, setRows] = useState<QuestionBankRow[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<QuestionBankRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<QuestionBankSort>("group");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [groupRows, classRows, bank] = await Promise.all([
      api<Group[]>("/learning/question-groups"),
      api<ClassOption[]>("/classes"),
      api<QuestionBankRow[]>("/learning/question-bank"),
    ]);
    setGroups(groupRows);
    setClasses(classRows);
    setRows(bank);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const sectionOptions = useMemo(
    () => withCurrentSection(sectionsForClass(classes, form.classId), form.sectionId, editing?.sectionName),
    [classes, form.classId, form.sectionId, editing],
  );
  const filtered = useMemo(() => sortQuestionBank(searchQuestionBank(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / QUESTION_BANK_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * QUESTION_BANK_PAGE_SIZE, page * QUESTION_BANK_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: QuestionBankSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: QuestionBankSort, label: string) {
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
    setForm((current) => ({ ...current, [key]: value, ...(key === "classId" ? { sectionId: "" } : {}) }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.groupId || !form.classId || !form.sectionId || !form.questionType || !form.question.trim() || !form.marks) {
      setError("Group, class, section, question type, question, and marks are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        groupId: form.groupId,
        classId: form.classId,
        sectionId: form.sectionId,
        questionType: form.questionType,
        question: form.question.trim(),
        marks: Number(form.marks),
      });
      if (editing) await api(`/learning/question-bank/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/question-bank", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the question.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: QuestionBankRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/learning/question-bank/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the question.");
    }
  }

  return (
    <ExamSection group="Online Exam" title="Question Bank" error={error}>
      <div className="vb-layout et-page mg-page qg-page qb-page">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Question Bank" : "Add Question Bank"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Group <i>*</i>
            </span>
            <select value={form.groupId} onChange={(event) => setField("groupId", event.target.value)} required>
              <option value="">Select Group *</option>
              {groups.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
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
              Question Type <i>*</i>
            </span>
            <select value={form.questionType} onChange={(event) => setField("questionType", event.target.value)} required>
              <option value="">Question Type *</option>
              {QUESTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Question <i>*</i>
            </span>
            <textarea rows={5} value={form.question} onChange={(event) => setField("question", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Marks <i>*</i>
            </span>
            <input type="number" min={1} step={1} value={form.marks} onChange={(event) => setField("marks", event.target.value)} required />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "SAVE QUESTION"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Question Bank List</h2>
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
              <button type="button" title="Copy" onClick={() => exportQuestionBank(filtered, "copy", "question-bank")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
              </button>
              <button type="button" title="Excel" onClick={() => exportQuestionBank(filtered, "excel", "question-bank")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportQuestionBank(filtered, "csv", "question-bank")}>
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
                  <th>{sortHead("group", "Group")}</th>
                  <th>{sortHead("class", "Class (Section)")}</th>
                  <th>{sortHead("question", "Question")}</th>
                  <th>{sortHead("type", "Type")}</th>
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
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.groupName}</td>
                      <td>{classSectionLabel(row.className, row.sectionName) || "-"}</td>
                      <td>{row.question}</td>
                      <td>{row.questionType}</td>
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
                                    groupId: row.groupId,
                                    classId: row.classId ?? "",
                                    sectionId: row.sectionId ?? "",
                                    questionType: row.questionType,
                                    question: row.question,
                                    marks: String(row.marks),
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * QUESTION_BANK_PAGE_SIZE + 1} to {Math.min(page * QUESTION_BANK_PAGE_SIZE, filtered.length)} of{" "}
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
