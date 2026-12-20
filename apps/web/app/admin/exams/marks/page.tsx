"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  registerQuery,
  subjectsForRegister,
  type ExamRegisterRow,
  type ExamSetupOption,
} from "@/lib/exam-register";

type ExamType = { id: string; name: string };

function MarksRegisterForm() {
  const search = useSearchParams();
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [setups, setSetups] = useState<ExamSetupOption[]>([]);
  const [typeId, setTypeId] = useState(search.get("typeId") ?? "");
  const [classId, setClassId] = useState(search.get("classId") ?? "");
  const [subjectId, setSubjectId] = useState(search.get("subjectId") ?? "");
  const [sectionId, setSectionId] = useState(search.get("sectionId") ?? "");
  const [rows, setRows] = useState<ExamRegisterRow[]>([]);
  const [searched, setSearched] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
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

  useEffect(() => {
    if (!typeId || !classId || !subjectId) return;
    setBusy(true);
    api<ExamRegisterRow[]>(`/learning/exam-register${registerQuery(typeId, classId, subjectId, sectionId)}`)
      .then((data) => {
        setRows(data);
        setSearched(true);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setBusy(false));
  }, []);

  const sectionOptions = useMemo(() => sectionsForClass(classes, classId, sections), [classes, classId, sections]);
  const subjectOptions = useMemo(() => subjectsForRegister(setups, typeId, classId, sectionId), [setups, typeId, classId, sectionId]);
  const addHref = `/admin/exams/marks/add${registerQuery(typeId, classId, subjectId, sectionId)}`;

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !classId || !subjectId) {
      setError("Exam, class, and subject are required.");
      setSearched(false);
      return;
    }
    setBusy(true);
    setError("");
    setMenuId(null);
    try {
      setRows(await api<ExamRegisterRow[]>(`/learning/exam-register${registerQuery(typeId, classId, subjectId, sectionId)}`));
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load marks register.");
      setSearched(false);
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ExamRegisterRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/learning/exam-register/${row.id}`, { method: "DELETE" });
      setRows((current) => current.filter((item) => item.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete marks.");
    }
  }

  return (
    <ExamSection group="Examination" title="Marks Register" error={error}>
      <form className="sa-card ms-criteria esch-card print:hidden" onSubmit={(event) => void onSearch(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="sa-add esch-add" href={addHref}>
            <i className="fa-solid fa-plus" /> Add Marks
          </Link>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esch-filters esch-filters-4">
          <label className="sa-field">
            <span className="sr-only">
              Exam <i>*</i>
            </span>
            <select
              value={typeId}
              onChange={(event) => {
                setTypeId(event.target.value);
                setSubjectId("");
                setSearched(false);
                setRows([]);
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
            <span className="sr-only">
              Class <i>*</i>
            </span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
                setSubjectId("");
                setSearched(false);
                setRows([]);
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
            <span className="sr-only">
              Subject <i>*</i>
            </span>
            <select
              value={subjectId}
              onChange={(event) => {
                setSubjectId(event.target.value);
                setSearched(false);
                setRows([]);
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
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} disabled={!classId}>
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
        <div className="vb-list aq-card sec-list sm-list bc-list esch-list">
          <div className="sm-list-head print:hidden">
            <h2>Marks Register</h2>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Admission No</th>
                  <th>Student Name</th>
                  <th>Roll No</th>
                  <th>Marks</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No Data Available In Table</td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{index + 1}</td>
                      <td>{row.registrationNo}</td>
                      <td>{row.studentName}</td>
                      <td>{row.rollNo || "-"}</td>
                      <td>{Number(row.obtained).toFixed(2)}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <Link href={`/admin/exams/marks/add${registerQuery(row.typeId, row.classId, row.subjectId, row.sectionId)}`}>
                                Edit
                              </Link>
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
        </div>
      ) : null}
    </ExamSection>
  );
}

export default function MarksRegisterPage() {
  return (
    <Suspense fallback={<ExamSection group="Examination" title="Marks Register" />}>
      <MarksRegisterForm />
    </Suspense>
  );
}
