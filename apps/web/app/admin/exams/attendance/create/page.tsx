"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  attendanceQuery,
  subjectsForAttendance,
  type ExamAttendanceDraft,
  type ExamSetupOption,
} from "@/lib/exam-attendance";

type ExamType = { id: string; name: string };

function ExamAttendanceCreateForm() {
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
  const [rows, setRows] = useState<ExamAttendanceDraft[]>([]);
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
  const subjectOptions = useMemo(() => subjectsForAttendance(setups, typeId, classId, sectionId), [setups, typeId, classId, sectionId]);

  async function loadDraft(nextType: string, nextClass: string, nextSubject: string, nextSection: string) {
    setRows(await api<ExamAttendanceDraft[]>(`/learning/exam-attendances/draft${attendanceQuery(nextType, nextClass, nextSubject, nextSection)}`));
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
      setRows([]);
    } finally {
      setBusy(false);
    }
  }

  async function onSave() {
    if (!searched) return;
    setBusy(true);
    setError("");
    try {
      await api("/learning/exam-attendances", {
        method: "PUT",
        body: JSON.stringify({
          typeId,
          classId,
          subjectId,
          sectionId,
          rows: rows.map((row) => ({ studentId: row.studentId, status: row.status })),
        }),
      });
      router.push(`/admin/exams/attendance${attendanceQuery(typeId, classId, subjectId, sectionId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save exam attendance.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ExamSection
      group="Examination"
      title="Exam Attendance Create"
      error={error}
      parent={{ label: "Exam Attendance", href: "/admin/exams/attendance" }}
    >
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
            <span className="sr-only">Class *</span>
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
            <span className="sr-only">Subject *</span>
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
            <select
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                setSearched(false);
                setRows([]);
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
        <div className="vb-list aq-card sec-list sm-list bc-list esch-list">
          <div className="sm-list-head print:hidden">
            <h2>Mark Attendance</h2>
            <div className="eatt-bulk">
              <button type="button" onClick={() => setRows((current) => current.map((row) => ({ ...row, status: "present" })))}>
                All Present
              </button>
              <button type="button" onClick={() => setRows((current) => current.map((row) => ({ ...row, status: "absent" })))}>
                All Absent
              </button>
            </div>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Admission No</th>
                  <th>Student Name</th>
                  <th>Roll No</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No Data Available In Table</td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={row.studentId}>
                      <td>{index + 1}</td>
                      <td>{row.registrationNo}</td>
                      <td>{row.studentName}</td>
                      <td>{row.rollNo || "-"}</td>
                      <td>
                        <div className="eatt-radios">
                          <label>
                            <input
                              type="radio"
                              name={`att-${row.studentId}`}
                              checked={row.status !== "absent"}
                              onChange={() => setRows((current) => current.map((item) => (item.studentId === row.studentId ? { ...item, status: "present" } : item)))}
                            />
                            Present
                          </label>
                          <label>
                            <input
                              type="radio"
                              name={`att-${row.studentId}`}
                              checked={row.status === "absent"}
                              onChange={() => setRows((current) => current.map((item) => (item.studentId === row.studentId ? { ...item, status: "absent" } : item)))}
                            />
                            Absent
                          </label>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="bc-save esch-save">
            <button className="sa-save" type="button" disabled={busy || rows.length === 0} onClick={() => void onSave()}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      ) : null}
    </ExamSection>
  );
}

export default function ExamAttendanceCreatePage() {
  return (
    <Suspense fallback={<ExamSection group="Examination" title="Exam Attendance Create" parent={{ label: "Exam Attendance", href: "/admin/exams/attendance" }} />}>
      <ExamAttendanceCreateForm />
    </Suspense>
  );
}
