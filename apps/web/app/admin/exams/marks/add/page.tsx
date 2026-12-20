"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  registerQuery,
  subjectsForRegister,
  type ExamRegisterDraft,
  type ExamRegisterDraftRow,
  type ExamRegisterDist,
  type ExamSetupOption,
} from "@/lib/exam-register";

type ExamType = { id: string; name: string };

function emptyDraft(): ExamRegisterDraft {
  return { examMark: "0", distributions: [], rows: [] };
}

function AddMarksForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [setups, setSetups] = useState<ExamSetupOption[]>([]);
  const [typeId, setTypeId] = useState(search.get("typeId") ?? "");
  const [classId, setClassId] = useState(search.get("classId") ?? "");
  const [subjectId, setSubjectId] = useState(search.get("subjectId") ?? "");
  const [sectionId, setSectionId] = useState(search.get("sectionId") ?? "");
  const [draft, setDraft] = useState<ExamRegisterDraft>(emptyDraft());
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<ExamType[]>("/learning/exam-types"),
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<ExamSetupOption[]>("/learning/exam-setups"),
    ])
      .then(([typeRows, classRows, sectionRows, setupRows]) => {
        setTypes(typeRows);
        setClasses(classRows);
        setSections(sectionRows);
        setSetups(setupRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const sectionOptions = useMemo(() => sectionsForClass(classes, classId, sections), [classes, classId, sections]);
  const subjectOptions = useMemo(() => subjectsForRegister(setups, typeId, classId, sectionId), [setups, typeId, classId, sectionId]);

  async function loadDraft(nextType: string, nextClass: string, nextSubject: string, nextSection: string) {
    const data = await api<ExamRegisterDraft>(`/learning/exam-register/draft${registerQuery(nextType, nextClass, nextSubject, nextSection)}`);
    setDraft(data);
    setSearched(true);
  }

  useEffect(() => {
    if (!typeId || !classId || !subjectId || !sectionId) return;
    loadDraft(typeId, classId, subjectId, sectionId).catch((err: Error) => setError(err.message));
  }, []);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !classId || !subjectId || !sectionId) {
      setError("Exam, class, subject, and section are required.");
      setSearched(false);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await loadDraft(typeId, classId, subjectId, sectionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load students for this exam.");
      setSearched(false);
      setDraft(emptyDraft());
    } finally {
      setBusy(false);
    }
  }

  function setObtained(studentId: string, value: string) {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.studentId === studentId ? { ...row, obtained: value } : row)),
    }));
  }

  function setPart(studentId: string, distId: string, value: string) {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => {
        if (row.studentId !== studentId) return row;
        const parts = { ...row.parts, [distId]: value };
        const obtained = current.distributions.reduce((sum, dist) => sum + Number(parts[dist.id] || 0), 0);
        return { ...row, parts, obtained: obtained.toFixed(2) };
      }),
    }));
  }

  async function onSave() {
    if (!searched) return;
    setBusy(true);
    setError("");
    try {
      await api("/learning/exam-register", {
        method: "PUT",
        body: JSON.stringify({
          typeId,
          classId,
          subjectId,
          sectionId,
          rows: draft.rows.map((row) => ({ studentId: row.studentId, obtained: row.obtained, parts: row.parts })),
        }),
      });
      router.push(`/admin/exams/marks${registerQuery(typeId, classId, subjectId, sectionId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save marks.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ExamSection group="Examination" title="Add Marks" error={error} parent={{ label: "Marks Register", href: "/admin/exams/marks" }}>
      <form className="sa-card ms-criteria esch-card print:hidden" onSubmit={(event) => void onSearch(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esch-filters esch-filters-4">
          <label className="sa-field">
            <span className="sr-only">Exam *</span>
            <select
              value={typeId}
              onChange={(event) => {
                setTypeId(event.target.value);
                setSubjectId("");
                setSearched(false);
                setDraft(emptyDraft());
              }}
              required
            >
              <option value="">Select Exam *</option>
              {types.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sr-only">Class *</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
                setSubjectId("");
                setSearched(false);
                setDraft(emptyDraft());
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
            <span className="sr-only">Subject *</span>
            <select
              value={subjectId}
              onChange={(event) => {
                setSubjectId(event.target.value);
                setSearched(false);
                setDraft(emptyDraft());
              }}
              required
            >
              <option value="">Select Subject *</option>
              {subjectOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sr-only">Section</span>
            <select
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                setSearched(false);
                setDraft(emptyDraft());
              }}
              disabled={!classId}
              required
            >
              <option value="">Select Section</option>
              {sectionOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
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

      {searched ? (
        <MarksSheet
          busy={busy}
          distributions={draft.distributions}
          examMark={draft.examMark}
          onSave={() => void onSave()}
          onObtained={setObtained}
          onPart={setPart}
          rows={draft.rows}
        />
      ) : null}
    </ExamSection>
  );
}

function MarksSheet({
  busy,
  distributions,
  examMark,
  onSave,
  onObtained,
  onPart,
  rows,
}: {
  busy: boolean;
  distributions: ExamRegisterDist[];
  examMark: string;
  onSave: () => void;
  onObtained: (studentId: string, value: string) => void;
  onPart: (studentId: string, distId: string, value: string) => void;
  rows: ExamRegisterDraftRow[];
}) {
  const colSpan = 4 + (distributions.length || 1) + 1;
  return (
    <div className="vb-list aq-card sec-list sm-list bc-list esch-list">
      <div className="sm-list-head print:hidden">
        <h2>Add Marks</h2>
        <p className="emk-cap">Exam mark {Number(examMark).toFixed(2)}</p>
      </div>
      <div className="esk-table-scroll">
        <table className="esk-table aq-table vb-table">
          <thead>
            <tr>
              <th>SL</th>
              <th>Admission No</th>
              <th>Student Name</th>
              <th>Roll No</th>
              {distributions.length ? (
                distributions.map((dist) => (
                  <th key={dist.id}>
                    {dist.title} ({Number(dist.marks).toFixed(0)})
                  </th>
                ))
              ) : (
                <th>Marks</th>
              )}
              {distributions.length ? <th>Total</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>No Data Available In Table</td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={row.studentId}>
                  <td>{index + 1}</td>
                  <td>{row.registrationNo}</td>
                  <td>{row.studentName}</td>
                  <td>{row.rollNo || "-"}</td>
                  {distributions.length ? (
                    distributions.map((dist) => (
                      <td key={dist.id}>
                        <input
                          className="emk-input"
                          inputMode="decimal"
                          max={dist.marks}
                          min="0"
                          onChange={(event) => onPart(row.studentId, dist.id, event.target.value)}
                          step="0.01"
                          type="number"
                          value={row.parts[dist.id] ?? ""}
                        />
                      </td>
                    ))
                  ) : (
                    <td>
                      <input
                        className="emk-input"
                        inputMode="decimal"
                        max={examMark}
                        min="0"
                        onChange={(event) => onObtained(row.studentId, event.target.value)}
                        step="0.01"
                        type="number"
                        value={row.obtained}
                      />
                    </td>
                  )}
                  {distributions.length ? <td>{Number(row.obtained || 0).toFixed(2)}</td> : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="bc-save esch-save">
        <button className="sa-save" type="button" disabled={busy || rows.length === 0} onClick={onSave}>
          <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

export default function AddMarksPage() {
  return (
    <Suspense fallback={<ExamSection group="Examination" title="Add Marks" parent={{ label: "Marks Register", href: "/admin/exams/marks" }} />}>
      <AddMarksForm />
    </Suspense>
  );
}
