"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api, type Institute } from "@/lib/api";
import {
  admitCardStudents,
  classSectionLabel,
  genderLabel,
  usableLogo,
  type ExamStudent,
} from "@/lib/exam-plan";

type ExamType = { id: string; name: string };
type ScheduleRow = {
  id: string;
  subjectName: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  room: string;
};

export default function AdmitCardsPage() {
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [students, setStudents] = useState<ExamStudent[]>([]);
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [typeId, setTypeId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [selected, setSelected] = useState("all");
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    Promise.all([
      api<ExamType[]>("/learning/exam-types"),
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<ExamStudent[]>("/students"),
      api<{ institute: Institute }>("/institute"),
    ])
      .then(([typeRows, classRows, sectionRows, studentRows, profile]) => {
        setTypes(typeRows);
        setClasses(classRows);
        setSections(sectionRows);
        setStudents(studentRows);
        setInstitute(profile.institute);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const sectionOptions = useMemo(() => sectionsForClass(classes, classId, sections), [classes, classId, sections]);
  const exam = types.find((row) => row.id === typeId) ?? null;
  const rows = useMemo(() => (searched ? admitCardStudents(students, classId, sectionId) : []), [students, classId, sectionId, searched]);
  const chosen = selected === "all" ? rows : rows.filter((row) => row.id === selected);
  const sectionName = sectionOptions.find((row) => row.id === sectionId)?.name ?? rows[0]?.sectionName ?? "";

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !classId || !sectionId) {
      setError("Exam, class, and section are required.");
      setSearched(false);
      setSchedules([]);
      return;
    }
    setBusy(true);
    setError("");
    setSelected("all");
    try {
      setSchedules(
        await api<ScheduleRow[]>(`/learning/exam-schedules?typeId=${encodeURIComponent(typeId)}&classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}`),
      );
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the student list.");
      setSearched(false);
      setSchedules([]);
    } finally {
      setBusy(false);
    }
  }

  function generate() {
    if (!exam) {
      setError("Exam, class, and section are required.");
      return;
    }
    if (!chosen.length) {
      setError("Select a student to generate an admit card.");
      return;
    }
    setError("");
    window.print();
  }

  return (
    <ExamSection group="Exam Plan" title="Generate Admit Card" error={error}>
      <form className="sa-card ms-criteria esch-card print:hidden" onSubmit={(event) => void onSearch(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esch-filters">
          <label className="sa-field">
            <span className="sr-only">Exam *</span>
            <select
              value={typeId}
              onChange={(event) => {
                setTypeId(event.target.value);
                setSearched(false);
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
                setSearched(false);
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
                setSearched(false);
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

      {searched ? (
        <div className="sa-card eac-list print:hidden">
          <h2>Student List</h2>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table eac-table">
              <thead>
                <tr>
                  <th>
                    <label className="eac-pick">
                      <input type="radio" name="admit-student" checked={selected === "all"} onChange={() => setSelected("all")} />
                      All
                    </label>
                  </th>
                  <th>Student Name</th>
                  <th>Admission No</th>
                  <th>Class</th>
                  <th>Father Name</th>
                  <th>Category</th>
                  <th>Gender</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No Data Available In Table</td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <label className="eac-pick">
                          <input type="radio" name="admit-student" checked={selected === row.id} onChange={() => setSelected(row.id)} />
                        </label>
                      </td>
                      <td>{row.name}</td>
                      <td>{row.registrationNo}</td>
                      <td>{classSectionLabel(row.className, row.sectionName || sectionName)}</td>
                      <td>{row.fatherName || ""}</td>
                      <td>{row.categoryName || ""}</td>
                      <td>{genderLabel(row.gender)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="eac-generate">
            <button className="sa-save" type="button" disabled={!rows.length} onClick={generate}>
              <i className="fa-solid fa-check" /> GENERATE ADMIT CARD
            </button>
          </div>
        </div>
      ) : null}

      {exam && chosen.length ? (
        <div className="hidden print:block eac-print">
          {chosen.map((row) => (
            <article className="eac-card" key={row.id}>
              <header className="eac-hero">
                <div className="ems-logo">
                  {usableLogo(institute?.logoUrl) && !logoFailed ? (
                    <img alt="" src={institute?.logoUrl ?? ""} onError={() => setLogoFailed(true)} />
                  ) : (
                    <i className="fa-solid fa-graduation-cap" />
                  )}
                </div>
                <div className="eac-school">
                  <strong>{institute?.name ?? "NEPATRONIX SMS"}</strong>
                  {institute?.address ? <span>{institute.address}</span> : null}
                  <span>
                    {institute?.email ? `Email: ${institute.email}` : ""}
                    {institute?.email && institute?.phone ? " · " : ""}
                    {institute?.phone ? `Phone: ${institute.phone}` : ""}
                  </span>
                </div>
                <b>ADMIT CARD</b>
              </header>
              <p className="eac-exam">{exam.name}</p>
              <div className="eac-body">
                <div className="eac-photo">
                  {row.photoUrl ? <img alt="" src={row.photoUrl} /> : <i className="fa-solid fa-user" />}
                </div>
                <dl>
                  <div>
                    <dt>Student Name</dt>
                    <dd>{row.name}</dd>
                  </div>
                  <div>
                    <dt>Admission No</dt>
                    <dd>{row.registrationNo}</dd>
                  </div>
                  <div>
                    <dt>Class</dt>
                    <dd>{classSectionLabel(row.className, row.sectionName || sectionName)}</dd>
                  </div>
                  <div>
                    <dt>Roll No</dt>
                    <dd>{row.rollNo || "-"}</dd>
                  </div>
                  <div>
                    <dt>Father Name</dt>
                    <dd>{row.fatherName || "-"}</dd>
                  </div>
                  <div>
                    <dt>Gender</dt>
                    <dd>{genderLabel(row.gender) || "-"}</dd>
                  </div>
                </dl>
              </div>
              {schedules.length ? (
                <table>
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Room</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((item) => (
                      <tr key={item.id}>
                        <td>{item.subjectName}</td>
                        <td>{item.examDate || "-"}</td>
                        <td>{item.startsAt && item.endsAt ? `${item.startsAt} – ${item.endsAt}` : item.startsAt || "-"}</td>
                        <td>{item.room || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </ExamSection>
  );
}
