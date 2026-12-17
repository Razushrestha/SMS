"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { materialPrettyDate } from "@/lib/study-materials";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };
type SubjectOpt = { id?: string; catalogId?: string; name: string };
type StudentStatus = "present" | "late" | "absent" | "half_day" | "holiday";
type SheetRow = {
  personId: string;
  registrationNo: string;
  rollNo: string;
  name: string;
  status: StudentStatus;
  note: string;
};
type Sheet = {
  date: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  holiday: boolean;
  rows: SheetRow[];
};

const choices: Array<{ value: StudentStatus; label: string }> = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "absent", label: "Absent" },
  { value: "half_day", label: "Half Day" },
];

function subjectKey(row: SubjectOpt) {
  return row.catalogId || row.id || "";
}

export default function SubjectWiseAttendancePage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectOpt[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [date, setDate] = useState(today());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const sections = useMemo(() => classes.find((item) => item.id === classId)?.sections ?? [], [classes, classId]);

  useEffect(() => {
    api<ClassRow[]>("/classes")
      .then(setClasses)
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    setSubjectId("");
    setSubjects([]);
    if (!classId) return;
    const query = sectionId
      ? `/assigned-subjects?classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}`
      : "";
    const load = query
      ? api<SubjectOpt[]>(query).then((rows) => (rows.length ? rows : api<SubjectOpt[]>("/subject-catalog")))
      : api<SubjectOpt[]>("/subject-catalog");
    load.then(setSubjects).catch((err: Error) => setError(err.message));
  }, [classId, sectionId]);

  async function search() {
    setError("");
    setMessage("");
    if (!classId) {
      setError("Class is required.");
      return;
    }
    if (sections.length && !sectionId) {
      setError("Section is required.");
      return;
    }
    if (!subjectId) {
      setError("Subject is required.");
      return;
    }
    if (!date) {
      setError("Attendance date is required.");
      return;
    }
    try {
      const query = new URLSearchParams({ classId, date, subjectId });
      if (sectionId) query.set("sectionId", sectionId);
      setSheet(await api<Sheet>(`/attendance/subjects?${query.toString()}`));
    } catch (err) {
      setSheet(null);
      setError(err instanceof Error ? err.message : "Could not open the sheet");
    }
  }

  function setStatus(personId: string, status: StudentStatus) {
    setSheet((current) =>
      current ? { ...current, holiday: false, rows: current.rows.map((row) => (row.personId === personId ? { ...row, status } : row)) } : current,
    );
  }

  function setNote(personId: string, note: string) {
    setSheet((current) =>
      current ? { ...current, rows: current.rows.map((row) => (row.personId === personId ? { ...row, note } : row)) } : current,
    );
  }

  function markHoliday() {
    setSheet((current) =>
      current ? { ...current, holiday: true, rows: current.rows.map((row) => ({ ...row, status: "holiday" })) } : current,
    );
  }

  async function save() {
    if (!sheet) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await api<{ message: string }>("/attendance/subjects", {
        method: "POST",
        body: JSON.stringify({
          classId: sheet.classId,
          sectionId: sheet.sectionId,
          subjectId: sheet.subjectId,
          date: sheet.date,
          marks: sheet.rows.map((row) => ({ personId: row.personId, status: row.status, note: row.note })),
        }),
      });
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save attendance");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="ms-page att-page swa-page">
      <div className="aq-top print:hidden">
        <h1>Subject Wise Attendance</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Subject Wise Attendance</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {message ? <p className="sl-note print:hidden">{message}</p> : null}

      <article className="sa-card ms-criteria print:hidden">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="swa-filters">
          <label className="sa-field">
            <span>Class *</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
              }}
            >
              <option value="">Select Class *</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Section *</span>
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
              <option value="">Select Section *</option>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Subject *</span>
            <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
              <option value="">Select Subject *</option>
              {subjects.map((item) => {
                const id = subjectKey(item);
                return (
                  <option key={id} value={id}>
                    {item.name}
                  </option>
                );
              })}
            </select>
          </label>
          <label className="sa-field">
            <span>Attendance Date *</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="button" onClick={() => void search()}>
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </article>

      {sheet ? (
        <article className="sa-card att-sheet">
          <div className="att-sheet-head">
            <h2>
              Subject Wise Attendance
              <span>
                | Class : {sheet.className}
                {sheet.sectionName ? `, Section : ${sheet.sectionName}` : ""}
                {`, Subject : ${sheet.subjectName}`}
                {`, Date : ${materialPrettyDate(sheet.date)}`}
              </span>
            </h2>
          </div>
          <button className="sa-import att-holiday" type="button" onClick={markHoliday}>
            Mark Holiday
          </button>
          {sheet.rows.length === 0 ? (
            <p className="sm-empty-msg att-empty">No Data Available In Table</p>
          ) : (
            <>
              <div className="esk-table-scroll">
                <table className="esk-table aq-table vb-table att-table">
                  <thead>
                    <tr>
                      <th>Admission No</th>
                      <th>Student Name</th>
                      <th>Roll Number</th>
                      <th>Attendance</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.rows.map((row) => (
                      <tr key={row.personId}>
                        <td>{row.registrationNo}</td>
                        <td>{row.name}</td>
                        <td>{row.rollNo || "0"}</td>
                        <td>
                          <div className="att-radios">
                            {choices.map((choice) => (
                              <label key={choice.value}>
                                <input
                                  type="radio"
                                  name={`swa-${row.personId}`}
                                  checked={row.status === choice.value}
                                  onChange={() => setStatus(row.personId, choice.value)}
                                />
                                {choice.label}
                              </label>
                            ))}
                          </div>
                        </td>
                        <td>
                          <input
                            className="att-note"
                            value={row.note}
                            placeholder="ADD NOTE HERE"
                            onChange={(event) => setNote(row.personId, event.target.value)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="att-save">
                <button className="sa-save" type="button" disabled={saving} onClick={() => void save()}>
                  {saving ? "Saving…" : "Save Attendance"}
                </button>
              </div>
            </>
          )}
        </article>
      ) : null}
    </section>
  );
}
