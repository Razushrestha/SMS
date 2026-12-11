"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ChildPicker } from "@/components/child-picker";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { api } from "@/lib/api";
import { usePortalStudent } from "@/lib/portal-student";

type ExamRow = { id: string; name: string; startDate: string; endDate: string };
type ClassRow = { id: string; name: string };
type Hit = { id: string; name: string; registrationNo: string; className: string };
type ClassReport = {
  className: string;
  exam: { id: string; name: string } | null;
  exams: string[];
  students: Array<{
    registrationNo: string;
    name: string;
    overallPercent: number | null;
    grade: string;
    exams: Array<{ name: string; percent: number | null; grade: string | null; status: string | null }>;
  }>;
  message: string | null;
};
type Card = {
  exam?: { id: string; name: string } | null;
  student: { registrationNo: string; name: string; className: string; dateOfBirth: string | null; gender: string | null; admissionDate: string };
  attendance: string;
  affective: { label: string; traits: Array<{ name: string; rating: number | null }> };
  psychomotor: { label: string; traits: Array<{ name: string; rating: number | null }> };
  overallPercent: number | null;
  grade: string;
  status: string;
  outOf5: number | string;
  position: number | null;
  unmarkedSections: string[];
  exams: Array<{ examName: string; percent: number | null; grade: string | null; status: string | null; sentence: string | null }>;
  classTests: Array<{ subjectName: string; percent: number }>;
  classComparison: { strength: number; average: number; max: number; min: number; position: number | null } | null;
};

export default function ReportCardPage() {
  const { ready, isPortal: isStudent, isParent, me, children, setMe, error: portalError } = usePortalStudent();
  const [card, setCard] = useState<Card | null>(null);
  const [classReport, setClassReport] = useState<ClassReport | null>(null);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [mode, setMode] = useState<"student" | "class">("student");
  const [examId, setExamId] = useState("");
  const [classId, setClassId] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [picked, setPicked] = useState<Hit | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready || !isStudent || !me) return;
    setCard(null);
    api<Card>(`/learning/report-cards?registration=${encodeURIComponent(me.registrationNo)}`)
      .then(setCard)
      .catch((err: Error) => setError(err.message));
  }, [ready, isStudent, me]);

  useEffect(() => {
    if (!ready || isStudent) return;
    Promise.all([api<ExamRow[]>("/learning/exams"), api<ClassRow[]>("/classes")])
      .then(([examRows, rooms]) => {
        setExams(examRows);
        setClasses(rooms);
      })
      .catch((err: Error) => setError(err.message));
  }, [ready, isStudent]);

  useEffect(() => {
    if (isStudent || picked) return;
    const text = query.trim();
    if (text.length < 2) {
      setHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      api<Hit[]>(`/students/lookup?q=${encodeURIComponent(text)}`)
        .then(setHits)
        .catch(() => setHits([]));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [query, picked, isStudent]);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    setCard(null);
    setClassReport(null);
    try {
      if (!examId) throw new Error("Select an exam");
      if (mode === "student") {
        const registration = picked?.registrationNo || query.trim();
        if (!registration) throw new Error("Search and select a student");
        setCard(await api<Card>(`/learning/report-cards?registration=${encodeURIComponent(registration)}&examId=${encodeURIComponent(examId)}`));
      } else {
        if (!classId) throw new Error("Select a class");
        setClassReport(await api<ClassReport>(`/learning/progress?classId=${encodeURIComponent(classId)}&examId=${encodeURIComponent(examId)}`));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the result card");
    } finally {
      setPending(false);
    }
  }

  return (
    <PageChrome
      icon="fa-light fa-file-lines"
      crumbs={isStudent ? [{ label: isParent ? "Report Card" : "My Report Card" }] : [{ label: "Exams", href: "/admin/exams" }, { label: "Result Card" }]}
      actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {card || classReport ? <button className="esk-btn-primary" type="button" onClick={() => window.print()}><i className="fa-light fa-print" /> Print</button> : null}
          {isStudent ? null : <Link className="esk-btn-ghost" href="/admin/report-cards/progress">Progress report</Link>}
        </div>
      }
    >
      <div className="print:hidden">
        {isStudent ? (
          <>
            <StudentPanelHead title={isParent ? "Report Card" : "My Report Card"} hint={isParent ? "Academic report for the selected child." : "Your academic report for the current term."} />
            {isParent ? <ChildPicker options={children} selected={me} onSelect={setMe} /> : null}
          </>
        ) : (
          <form className="rc-gen" onSubmit={generate}>
            <div className="rc-tabs" role="tablist">
              <button type="button" className={mode === "student" ? "on" : ""} onClick={() => setMode("student")}>
                <i className="fa-light fa-user" /> Student Wise
              </button>
              <button type="button" className={mode === "class" ? "on" : ""} onClick={() => setMode("class")}>
                <i className="fa-light fa-users" /> Class Wise
              </button>
            </div>
            <header className="rc-gen-head">
              <span>1</span>
              <h1>{mode === "student" ? "Generate Student Result Card" : "Generate Class Result Card"}</h1>
            </header>
            <label className="rc-field">
              <span>Select exam</span>
              <select value={examId} onChange={(event) => setExamId(event.target.value)} required>
                <option value="">Select Exam</option>
                {exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name}
                  </option>
                ))}
              </select>
            </label>
            {mode === "student" ? (
              <label className="rc-field">
                <span>Search student</span>
                <input
                  value={picked ? `${picked.name} · ${picked.registrationNo}` : query}
                  onChange={(event) => {
                    setPicked(null);
                    setQuery(event.target.value);
                  }}
                  placeholder="Type student name or registration number"
                  required
                />
                {hits.length && !picked ? (
                  <div className="rc-hits">
                    {hits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        onClick={() => {
                          setPicked(hit);
                          setQuery(`${hit.name} · ${hit.registrationNo}`);
                          setHits([]);
                        }}
                      >
                        {hit.name} · {hit.registrationNo} · {hit.className}
                      </button>
                    ))}
                  </div>
                ) : null}
              </label>
            ) : (
              <label className="rc-field">
                <span>Select class</span>
                <select value={classId} onChange={(event) => setClassId(event.target.value)} required>
                  <option value="">Select Class</option>
                  {classes.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {error ? <p className="rc-error">{error}</p> : null}
            <button className="rc-go" disabled={pending} type="submit">
              <i className="fa-light fa-file-lines" /> {pending ? "Generating…" : "Generate Result Card"}
            </button>
          </form>
        )}
        {isStudent && (error || portalError) ? <p className="mb-3 text-sm text-red-600">{error || portalError}</p> : null}
      </div>
      {card ? (
        <article className="esk-rc mx-auto mt-2 max-w-4xl">
          <div className="esk-rc-hero">
            <div>
              <h2>{card.student.name}</h2>
              {card.exam ? <p>{card.exam.name}</p> : null}
              <p>Reg: {card.student.registrationNo} · Class: {card.student.className}</p>
              <p>
                {card.student.dateOfBirth ? `DOB: ${card.student.dateOfBirth}` : "DOB: —"}
                {" · "}
                ADM: {card.student.admissionDate}
                {card.student.gender ? ` · ${card.student.gender}` : ""}
              </p>
            </div>
            <div className="esk-rc-stats">
              <div className="esk-rc-stat"><strong>{card.attendance}</strong><span>Attendance</span></div>
              <div className="esk-rc-stat"><strong>{card.overallPercent ?? "—"}%</strong><span>Overall Score</span></div>
              <div className="esk-rc-stat"><strong>{card.grade || "—"}</strong><span>Grade</span></div>
              <div className="esk-rc-stat"><strong>{card.position ?? "—"}</strong><span>{card.outOf5} / 5</span></div>
            </div>
          </div>

          <section className="esk-rc-section">
            <h3>Cognitive Domain - Examination</h3>
            {card.exams.length ? (
              <table className="esk-rc-table">
                <thead>
                  <tr>
                    <th>Examination</th>
                    <th>%</th>
                    <th>Grade</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {card.exams.map((exam) => (
                    <tr key={exam.examName}>
                      <td>
                        <strong>{exam.examName}</strong>
                        {exam.sentence ? <p className="text-xs text-[var(--esk-muted)]">{exam.sentence}</p> : null}
                      </td>
                      <td>{exam.percent ?? "—"}%</td>
                      <td>{exam.grade ?? "—"}</td>
                      <td>{exam.status ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-[var(--esk-muted)]">No examination marks yet.</p>
            )}
          </section>

          <section className="esk-rc-section">
            <h3>Cognitive Domain - Class Tests</h3>
            {card.classTests.length ? (
              <table className="esk-rc-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Average</th>
                  </tr>
                </thead>
                <tbody>
                  {card.classTests.map((test) => (
                    <tr key={test.subjectName}>
                      <td>{test.subjectName}</td>
                      <td>{test.percent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-[var(--esk-muted)]">No class test marks yet.</p>
            )}
          </section>

          {card.classComparison ? (
            <section className="esk-rc-section">
              <h3>Comparison with Class</h3>
              <div className="esk-rc-stats">
                <div className="esk-rc-stat"><strong>{card.classComparison.strength}</strong><span>Class Strength</span></div>
                <div className="esk-rc-stat"><strong>{card.classComparison.average}%</strong><span>Class Average</span></div>
                <div className="esk-rc-stat"><strong>{card.classComparison.max}%</strong><span>Max Average</span></div>
                <div className="esk-rc-stat"><strong>{card.classComparison.min}%</strong><span>Min Average</span></div>
              </div>
            </section>
          ) : null}

          <section className="esk-rc-section">
            <h3>Affective Domains · {card.affective.label}</h3>
            <div className="esk-rc-traits">
              {card.affective.traits.filter((trait) => trait.rating !== null).map((trait) => (
                <div key={trait.name}><span>{trait.name}</span><strong>{trait.rating} / 5</strong></div>
              ))}
              {!card.affective.traits.some((trait) => trait.rating !== null) ? <p className="text-sm text-[var(--esk-muted)]">Not rated yet.</p> : null}
            </div>
          </section>

          <section className="esk-rc-section">
            <h3>Psychomotor Domains · {card.psychomotor.label}</h3>
            <div className="esk-rc-traits">
              {card.psychomotor.traits.filter((trait) => trait.rating !== null).map((trait) => (
                <div key={trait.name}><span>{trait.name}</span><strong>{trait.rating} / 5</strong></div>
              ))}
              {!card.psychomotor.traits.some((trait) => trait.rating !== null) ? <p className="text-sm text-[var(--esk-muted)]">Not rated yet.</p> : null}
            </div>
          </section>

          {card.unmarkedSections.length ? (
            <p className="mt-4 text-xs text-[var(--esk-muted)]">Not rated: {card.unmarkedSections.join(", ")}</p>
          ) : null}
        </article>
      ) : classReport ? (
        <article className="esk-rc mx-auto mt-4 max-w-5xl">
          <div className="esk-rc-hero">
            <div>
              <h2>{classReport.className}</h2>
              <p>{classReport.exam?.name ?? "All exams"} · {classReport.students.length} students</p>
            </div>
          </div>
          {classReport.message ? (
            <p className="p-4 text-sm text-[var(--esk-muted)]">{classReport.message}</p>
          ) : (
            <section className="esk-rc-section">
              <table className="esk-rc-table">
                <thead>
                  <tr>
                    <th>Reg</th>
                    <th>Name</th>
                    {classReport.exams.map((name) => (
                      <th key={name}>{name}</th>
                    ))}
                    <th>Overall</th>
                    <th>Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {classReport.students.map((student) => (
                    <tr key={student.registrationNo}>
                      <td>{student.registrationNo}</td>
                      <td>{student.name}</td>
                      {student.exams.map((exam) => (
                        <td key={exam.name}>{exam.percent ?? "—"}{exam.percent !== null ? "%" : ""}</td>
                      ))}
                      <td>{student.overallPercent ?? "—"}{student.overallPercent !== null ? "%" : ""}</td>
                      <td>{student.grade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </article>
      ) : isStudent && ready ? (
        <p className="text-sm text-[var(--esk-muted)]">Loading your report card…</p>
      ) : null}
    </PageChrome>
  );
}
