"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { api } from "@/lib/api";
import { activeExamStudents, seatLabel, type ClassOption, type ExamOption, type ExamStudent } from "@/lib/exam-plan";

export default function SeatPlanPage() {
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [students, setStudents] = useState<ExamStudent[]>([]);
  const [examId, setExamId] = useState("");
  const [classId, setClassId] = useState("");
  const [room, setRoom] = useState("");
  const [quick, setQuick] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<ExamOption[]>("/learning/exams"), api<ClassOption[]>("/classes"), api<ExamStudent[]>("/students")])
      .then(([examRows, classRows, studentRows]) => {
        setExams(examRows);
        setClasses(classRows);
        setStudents(studentRows);
        if (examRows[0]) setExamId(examRows[0].id);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const exam = exams.find((row) => row.id === examId) ?? null;
  const rows = useMemo(() => {
    const found = activeExamStudents(students, classId);
    const needle = quick.trim().toLowerCase();
    if (!needle) return found;
    return found.filter((row) => [row.registrationNo, row.name, row.className, row.sectionName, row.rollNo].join(" ").toLowerCase().includes(needle));
  }, [students, classId, quick]);

  return (
    <ExamSection group="Exam Plan" title="Seat Plan" error={error}>
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => event.preventDefault()}>
          <div className="sa-toolbar">
            <h2>Select Exam</h2>
          </div>
          <label className="sa-field">
            <span>
              Exam <i>*</i>
            </span>
            <select value={examId} onChange={(event) => setExamId(event.target.value)}>
              <option value="">Exam *</option>
              {exams.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Class</span>
            <select value={classId} onChange={(event) => setClassId(event.target.value)}>
              <option value="">All Classes</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Room</span>
            <input value={room} onChange={(event) => setRoom(event.target.value)} placeholder="Hall / Room" />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="button" disabled={!exam || rows.length === 0} onClick={() => window.print()}>
              <i className="fa-solid fa-check" /> Print Seat Plan
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Seat Plan List</h2>
            <label className="aq-quick">
              <i className="fa-solid fa-magnifying-glass" />
              <input value={quick} onChange={(event) => setQuick(event.target.value)} placeholder="SEARCH" />
            </label>
          </div>
          <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Seat</th>
                  <th>Admission No</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Roll</th>
                </tr>
              </thead>
              <tbody>
                {!examId ? (
                  <tr>
                    <td colSpan={6}>Select an exam to load the seat plan</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No Data Available In Table</td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={row.id}>
                      <td>{index + 1}</td>
                      <td>{seatLabel(index)}</td>
                      <td>{row.registrationNo}</td>
                      <td>{row.name}</td>
                      <td>
                        {row.className}
                        {row.sectionName ? ` - ${row.sectionName}` : ""}
                      </td>
                      <td>{row.rollNo || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {exam && rows.length ? (
        <article className="hidden print:block ep-print">
          <h2>Seat Plan</h2>
          <p>
            {exam.name}
            {room ? ` · ${room}` : ""}
          </p>
          <table className="esk-table">
            <thead>
              <tr>
                <th>Seat</th>
                <th>Student</th>
                <th>Admission No</th>
                <th>Class</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id}>
                  <td>{seatLabel(index)}</td>
                  <td>{row.name}</td>
                  <td>{row.registrationNo}</td>
                  <td>
                    {row.className}
                    {row.sectionName ? ` - ${row.sectionName}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      ) : null}
    </ExamSection>
  );
}
