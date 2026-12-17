"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };
type Student = {
  id: string;
  name: string;
  registrationNo: string;
  classId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  academicSession: string | null;
};
type Extra = { id: string; studentId: string; studentName: string; classId: string; className: string; homeClass: string };

function academicYears() {
  const year = new Date().getFullYear();
  return [year - 1, year, year + 1].map((item) => `${item}(Jan-Dec)`);
}

export default function MultiClassStudentPage() {
  const years = useMemo(academicYears, []);
  const [rows, setRows] = useState<Extra[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [year, setYear] = useState(years[1] ?? "");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [searchedId, setSearchedId] = useState("");
  const [extraClassId, setExtraClassId] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const sections = useMemo(() => classes.find((item) => item.id === classId)?.sections ?? [], [classes, classId]);
  const studentChoices = useMemo(() => {
    return students.filter((row) => {
      if (year && row.academicSession && row.academicSession !== year) return false;
      if (classId && row.classId !== classId) return false;
      if (sectionId && row.sectionId !== sectionId) return false;
      return true;
    });
  }, [students, year, classId, sectionId]);

  const selected = students.find((row) => row.id === searchedId);
  const assigned = rows.filter((row) => row.studentId === searchedId);
  const extraOptions = classes.filter((item) => item.id !== selected?.classId && !assigned.some((row) => row.classId === item.id));

  async function load() {
    const [extra, people, rooms] = await Promise.all([
      api<Extra[]>("/student-extra-classes"),
      api<Student[]>("/students"),
      api<ClassRow[]>("/classes"),
    ]);
    setRows(extra);
    setStudents(people);
    setClasses(rooms);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  function search() {
    setError("");
    setNote("");
    if (!studentId) {
      setError("Student is required.");
      setSearchedId("");
      return;
    }
    setSearchedId(studentId);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!searchedId || !extraClassId) return;
    setError("");
    setNote("");
    try {
      setRows(await api<Extra[]>("/student-extra-classes", { method: "POST", body: JSON.stringify({ studentId: searchedId, classId: extraClassId }) }));
      setExtraClassId("");
      setNote("Extra class assigned. Fees stay on the home class.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign the extra class.");
    }
  }

  async function remove(row: Extra) {
    setError("");
    try {
      await api(`/student-extra-classes/${row.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the extra class.");
    }
  }

  return (
    <section className="ms-page mc-page">
      <div className="aq-top print:hidden">
        <h1>Multi Class Student</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Multi Class Student</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <article className="sa-card ms-criteria print:hidden">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <div className="sa-actions">
            <Link className="sa-import" href="/admin/students/delete">
              <i className="fa-solid fa-trash" /> Delete Student Record
            </Link>
            <Link className="os-fab" href="/admin" title="Dashboard">
              <i className="fa-solid fa-house" />
            </Link>
          </div>
        </div>
        <div className="mc-filters">
          <label className="sa-field">
            <span>Academic Year</span>
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Class</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
                setStudentId("");
              }}
            >
              <option value="">Select Class</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Section</span>
            <select
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                setStudentId("");
              }}
            >
              <option value="">Select Section</option>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Student</span>
            <select value={studentId} onChange={(event) => setStudentId(event.target.value)}>
              <option value="">Select Student</option>
              {studentChoices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.registrationNo ? `${item.registrationNo} · ${item.name}` : item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="button" onClick={search}>
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </article>

      {selected ? (
        <article className="sa-card ms-list sec-list">
          <div className="sm-list-head">
            <h2>
              {selected.name}
              <small>
                Home class {selected.className}
                {selected.sectionName ? `(${selected.sectionName})` : ""}
              </small>
            </h2>
          </div>
          <form className="mc-assign print:hidden" onSubmit={(event) => void onSave(event)}>
            <label className="sa-field">
              <span>Extra Class</span>
              <select value={extraClassId} onChange={(event) => setExtraClassId(event.target.value)} required>
                <option value="">Select extra class</option>
                {extraOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="sa-save" type="submit">
              <i className="fa-solid fa-check" /> Assign Class
            </button>
          </form>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Extra Class</th>
                  <th>Home Class</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assigned.length === 0 ? (
                  <tr>
                    <td colSpan={4}>&nbsp;</td>
                  </tr>
                ) : (
                  assigned.map((row, index) => (
                    <tr key={row.id}>
                      <td>{index + 1}</td>
                      <td>{row.className}</td>
                      <td>{row.homeClass}</td>
                      <td>
                        <button className="cl-select" type="button" onClick={() => void remove(row)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {assigned.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
          </div>
        </article>
      ) : null}
    </section>
  );
}
