"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ExamSection } from "@/components/exam-section";
import { api } from "@/lib/api";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import {
  EXAM_SETUP_PAGE_SIZE,
  exportExamSetups,
  searchExamSetups,
  sortExamSetups,
  type ExamSetupRow,
  type ExamSetupSort,
} from "@/lib/exam-setup";

type ExamType = { id: string; name: string };
type Subject = { id: string; name: string };
type Dist = { title: string; marks: string };

function ExamSetupForm() {
  const search = useSearchParams();
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [rows, setRows] = useState<ExamSetupRow[]>([]);
  const [typeId, setTypeId] = useState(search.get("typeId") ?? "");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [examMark, setExamMark] = useState("0");
  const [dists, setDists] = useState<Dist[]>([{ title: "", marks: "0" }]);
  const [editing, setEditing] = useState<ExamSetupRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<ExamSetupSort>("sl");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [typeRows, classRows, sectionRows, setupRows] = await Promise.all([
      api<ExamType[]>("/learning/exam-types"),
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<ExamSetupRow[]>("/learning/exam-setups"),
    ]);
    setTypes(typeRows);
    setClasses(classRows);
    setSections(sectionRows);
    setRows(setupRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    const preset = search.get("typeId");
    if (preset) setTypeId(preset);
  }, [search]);

  useEffect(() => {
    if (!classId) {
      setSubjects([]);
      return;
    }
    api<Subject[]>(`/subjects?classId=${classId}`)
      .then(setSubjects)
      .catch((err: Error) => setError(err.message));
  }, [classId]);

  const sectionOptions = sectionsForClass(classes, classId, sections);
  const distTotal = dists.reduce((sum, row) => sum + (Number(row.marks) || 0), 0);
  const filtered = useMemo(() => sortExamSetups(searchExamSetups(rows, quick), sortKey, sortDir), [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / EXAM_SETUP_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * EXAM_SETUP_PAGE_SIZE, page * EXAM_SETUP_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: ExamSetupSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: ExamSetupSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setTypeId("");
    setClassId("");
    setSectionId("");
    setSubjectId("");
    setExamMark("0");
    setDists([{ title: "", marks: "0" }]);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !classId || !sectionId || !subjectId) {
      setError("Exam system, class, section, and subject are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        typeId,
        classId,
        sectionId,
        subjectId,
        examMark: Number(examMark),
        distributions: dists.filter((row) => row.title.trim()),
      });
      if (editing) await api(`/learning/exam-setups/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/exam-setups", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the exam setup.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ExamSetupRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/learning/exam-setups/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the exam setup.");
    }
  }

  function editItem(row: ExamSetupRow) {
    setEditing(row);
    setTypeId(row.typeId);
    setClassId(row.classId);
    setSectionId(row.sectionId);
    setSubjectId(row.subjectId);
    setExamMark(String(Number(row.examMark)));
    setDists(row.distributions.length ? row.distributions.map((item) => ({ title: item.title, marks: String(Number(item.marks)) })) : [{ title: "", marks: "0" }]);
    setMenuId(null);
  }

  return (
    <ExamSection group="Examinations" title="Exam Setup" error={error}>
      <div className="vb-layout et-page es-page">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Exam" : "Add Exam"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Exam System <i>*</i>
            </span>
            <select value={typeId} onChange={(event) => setTypeId(event.target.value)} required>
              <option value="">Exam System *</option>
              {types.map((row) => (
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
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
                setSubjectId("");
              }}
              required
            >
              <option value="">Class *</option>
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
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} required>
              <option value="">Section *</option>
              {sectionOptions.map((row) => (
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
            <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} required>
              <option value="">Subject *</option>
              {subjects.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Exam Mark <i>*</i>
            </span>
            <input type="number" min={0} step="0.01" value={examMark} onChange={(event) => setExamMark(event.target.value)} required />
          </label>

          <div className="es-dist">
            <div className="es-dist-head">
              <h3>Add Mark Distributions</h3>
              <button type="button" title="Add" onClick={() => setDists((current) => [...current, { title: "", marks: "0" }])}>
                <i className="fa-solid fa-plus" />
              </button>
            </div>
            <div className="es-dist-cols">
              <span>Exam Title</span>
              <span>Exam Mark</span>
              <span>Action</span>
            </div>
            {dists.map((row, index) => (
              <div className="es-dist-row" key={`d-${index}`}>
                <input value={row.title} onChange={(event) => setDists((current) => current.map((item, i) => (i === index ? { ...item, title: event.target.value } : item)))} />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={row.marks}
                  onChange={(event) => setDists((current) => current.map((item, i) => (i === index ? { ...item, marks: event.target.value } : item)))}
                />
                <button type="button" title="Remove" onClick={() => setDists((current) => (current.length === 1 ? [{ title: "", marks: "0" }] : current.filter((_, i) => i !== index)))}>
                  <i className="fa-solid fa-trash" />
                </button>
              </div>
            ))}
            <label className="es-total">
              <span>Total</span>
              <input value={Number.isFinite(distTotal) ? distTotal : 0} readOnly />
            </label>
          </div>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Exam List</h2>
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
              <button type="button" title="Copy" onClick={() => exportExamSetups(filtered, "copy", "exam-setup")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportExamSetups(filtered, "excel", "exam-setup")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportExamSetups(filtered, "csv", "exam-setup")}>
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
                  <th>{sortHead("title", "Exam Title")}</th>
                  <th>{sortHead("class", "Class")}</th>
                  <th>{sortHead("section", "Section")}</th>
                  <th>{sortHead("subject", "Subject")}</th>
                  <th>{sortHead("mark", "Total Mark")}</th>
                  <th>
                    <span className="sec-sort">
                      Mark Distribution <i className="fa-solid fa-sort" />
                    </span>
                  </th>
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
                    <td colSpan={8}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * EXAM_SETUP_PAGE_SIZE + index + 1}</td>
                      <td>{row.examTitle}</td>
                      <td>{row.className}</td>
                      <td>{row.sectionName}</td>
                      <td>{row.subjectName}</td>
                      <td>{Number(row.examMark)}</td>
                      <td>
                        {row.distributions.length === 0 ? (
                          0
                        ) : (
                          <ul className="es-marks">
                            {row.distributions.map((item) => (
                              <li key={`${item.title}-${item.marks}`}>
                                <span>{item.title}</span>
                                <strong>{Number(item.marks)}</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * EXAM_SETUP_PAGE_SIZE + 1} to {Math.min(page * EXAM_SETUP_PAGE_SIZE, filtered.length)} of{" "}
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

export default function ExamSetupPage() {
  return (
    <Suspense fallback={<ExamSection group="Examinations" title="Exam Setup" />}>
      <ExamSetupForm />
    </Suspense>
  );
}
