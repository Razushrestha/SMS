"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { registerQuery, subjectsForMarksheet, type ExamSetupOption } from "@/lib/exam-register";

type ExamType = { id: string; name: string };

type MarksheetRow = {
  studentName: string;
  registrationNo: string;
  rollNo: string;
  position: number;
  totalMark: string;
  passMark: string;
  obtained: string;
  result: string;
  grade: string;
};

type Marksheet = {
  examName: string;
  subjectName: string;
  className: string;
  sectionName: string;
  institute: { name: string; address: string; email: string; phone: string; logoUrl: string | null };
  rows: MarksheetRow[];
};

function usableLogo(url: string | null) {
  if (!url) return false;
  if (url.startsWith("data:") && url.length < 800) return false;
  return true;
}

export default function MarksheetReportPage() {
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [setups, setSetups] = useState<ExamSetupOption[]>([]);
  const [typeId, setTypeId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [sheet, setSheet] = useState<Marksheet | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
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
  const subjectOptions = useMemo(() => subjectsForMarksheet(setups, typeId, classId, sectionId), [setups, typeId, classId, sectionId]);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !subjectId || !classId || !sectionId) {
      setError("Exam, subject, class, and section are required.");
      setSheet(null);
      return;
    }
    setBusy(true);
    setError("");
    try {
      setLogoFailed(false);
      setSheet(await api<Marksheet>(`/learning/exam-marksheets${registerQuery(typeId, classId, subjectId, sectionId)}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the marksheet report.");
      setSheet(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ExamSection group="Exam" title="Marksheet Report" error={error}>
      <form className="sa-card ms-criteria esch-card print:hidden" onSubmit={(event) => void onSearch(event)}>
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
                setSheet(null);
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
            <span className="sr-only">Subject *</span>
            <select
              value={subjectId}
              onChange={(event) => {
                setSubjectId(event.target.value);
                setSheet(null);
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
            <span className="sr-only">Class *</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
                setSheet(null);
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
            <span className="sr-only">Section *</span>
            <select
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                setSheet(null);
              }}
              disabled={!classId}
              required
            >
              <option value="">Select Section *</option>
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
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "SEARCH"}
          </button>
        </div>
      </form>

      {sheet ? (
        <article className="ems-sheet">
          <div className="ems-toolbar print:hidden">
            <h2>Marksheet Report</h2>
            <button className="sa-save ems-print" type="button" onClick={() => window.print()}>
              <i className="fa-solid fa-print" /> PRINT
            </button>
          </div>
          <header className="ems-hero">
            <div className="ems-logo">
              {usableLogo(sheet.institute.logoUrl) && !logoFailed ? (
                <img alt="" src={sheet.institute.logoUrl ?? ""} onError={() => setLogoFailed(true)} />
              ) : (
                <i className="fa-solid fa-graduation-cap" />
              )}
            </div>
            <div className="ems-meta">
              <p>
                <strong>Exam :</strong> {sheet.examName}
              </p>
              <p>
                <strong>Subject :</strong> {sheet.subjectName}
              </p>
              <p>
                <strong>Class :</strong> {sheet.className} ({sheet.sectionName})
              </p>
            </div>
            <div className="ems-school">
              <strong>{sheet.institute.name}</strong>
              {sheet.institute.address ? <span>{sheet.institute.address}</span> : null}
              {sheet.institute.email || sheet.institute.phone ? (
                <span>
                  {sheet.institute.email ? `Email: ${sheet.institute.email}` : ""}
                  {sheet.institute.email && sheet.institute.phone ? " · " : ""}
                  {sheet.institute.phone ? `Phone: ${sheet.institute.phone}` : ""}
                </span>
              ) : null}
            </div>
          </header>
          <h3>MARKSHEET REPORT</h3>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table ems-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Admission No</th>
                  <th>Roll No</th>
                  <th>Position</th>
                  <th>Total Mark</th>
                  <th>Pass Mark</th>
                  <th>Obtained Mark</th>
                  <th>Result</th>
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                {sheet.rows.length === 0 ? (
                  <tr>
                    <td colSpan={9}>No Data Available In Table</td>
                  </tr>
                ) : (
                  sheet.rows.map((row) => (
                    <tr key={`${row.registrationNo}-${row.studentName}`}>
                      <td>{row.studentName}</td>
                      <td>{row.registrationNo}</td>
                      <td>{row.rollNo || "-"}</td>
                      <td>{row.position}</td>
                      <td>{row.totalMark}</td>
                      <td>{row.passMark}</td>
                      <td>{row.obtained}</td>
                      <td className={row.result === "Fail" ? "is-fail" : "is-pass"}>{row.result}</td>
                      <td>{row.grade}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      ) : null}
    </ExamSection>
  );
}
