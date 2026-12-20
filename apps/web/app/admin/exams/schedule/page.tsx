"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { scheduleQuery, type ExamScheduleRow } from "@/lib/exam-schedule";

type ExamType = { id: string; name: string };

export default function ExamSchedulePage() {
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [typeId, setTypeId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [rows, setRows] = useState<ExamScheduleRow[]>([]);
  const [searched, setSearched] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<ExamType[]>("/learning/exam-types"), api<ClassOption[]>("/classes"), api<SectionOption[]>("/sections")])
      .then(([typeRows, classRows, sectionRows]) => {
        setTypes(typeRows);
        setClasses(classRows);
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const sectionOptions = useMemo(() => sectionsForClass(classes, classId, sections), [classes, classId, sections]);
  const createHref = `/admin/exams/schedule/create${scheduleQuery(typeId, classId, sectionId)}`;

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !classId) {
      setError("Exam and class are required.");
      setSearched(false);
      return;
    }
    setBusy(true);
    setError("");
    setMenuId(null);
    try {
      setRows(await api<ExamScheduleRow[]>(`/learning/exam-schedules${scheduleQuery(typeId, classId, sectionId)}`));
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the exam schedule.");
      setSearched(false);
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ExamScheduleRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/learning/exam-schedules/${row.id}`, { method: "DELETE" });
      setRows((current) => current.filter((item) => item.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the exam schedule.");
    }
  }

  return (
    <ExamSection group="Examinations" title="Exam Schedule" error={error}>
      <form className="sa-card ms-criteria esch-card print:hidden" onSubmit={(event) => void onSearch(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="sa-add esch-add" href={createHref}>
            <i className="fa-solid fa-plus" /> Add Exam Schedule
          </Link>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esch-filters">
          <label className="sa-field">
            <span>
              Exam <i>*</i>
            </span>
            <select
              value={typeId}
              onChange={(event) => {
                setTypeId(event.target.value);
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
            <span>
              Class <i>*</i>
            </span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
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
            <span>Section</span>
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
            <h2>Exam Schedule List</h2>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Start Time</th>
                  <th>End Time</th>
                  <th>Room</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No Data Available In Table</td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{index + 1}</td>
                      <td>{row.subjectName}</td>
                      <td>{row.examDate || "-"}</td>
                      <td>{row.startsAt || "-"}</td>
                      <td>{row.endsAt || "-"}</td>
                      <td>{row.room || "-"}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <Link href={`/admin/exams/schedule/create${scheduleQuery(row.typeId, row.classId, row.sectionId)}`}>Edit</Link>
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
