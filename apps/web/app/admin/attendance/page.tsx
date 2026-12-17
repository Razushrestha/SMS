"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { api, type Institute } from "@/lib/api";
import { today } from "@/lib/dates";
import { materialPrettyDate } from "@/lib/study-materials";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };
type StudentStatus = "present" | "late" | "absent" | "half_day" | "holiday";
type SheetRow = {
  personId: string;
  registrationNo: string;
  rollNo: string;
  name: string;
  status: StudentStatus;
  note: string;
  saved: boolean;
};
type Sheet = {
  date: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  holiday: boolean;
  rows: SheetRow[];
};
type OwnDay = { date: string; status: string; inTime: string | null; outTime: string | null };
type OwnPerson = { name: string; className: string; today: { status: string; inTime: string | null; outTime: string | null }; month: OwnDay[] };
type Own = { today: string; month: string; message: string; people: OwnPerson[] };

const statusLabel: Record<string, string> = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  half_day: "Half Day",
  holiday: "Holiday",
  leave: "On Leave",
  "not marked": "not marked",
};

const choices: Array<{ value: StudentStatus; label: string }> = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "absent", label: "Absent" },
  { value: "half_day", label: "Half Day" },
];

export default function StudentAttendancePage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(today());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [own, setOwn] = useState<Own | null>(null);
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const sections = useMemo(() => classes.find((item) => item.id === classId)?.sections ?? [], [classes, classId]);

  useEffect(() => {
    api<{ user: { role: string } }>("/auth/me")
      .then((session) => {
        if (session.user.role === "student" || session.user.role === "parent") {
          return Promise.all([api<Own>("/attendance/own"), api<{ institute: Institute }>("/institute")]).then(([attendance, profile]) => {
            setOwn(attendance);
            setInstitute(profile.institute);
          });
        }
        return Promise.all([api<ClassRow[]>("/classes"), api<{ institute: Institute }>("/institute")]).then(([rooms, profile]) => {
          setClasses(rooms);
          setInstitute(profile.institute);
        });
      })
      .catch((err: Error) => setError(err.message));
  }, []);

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
    if (!date) {
      setError("Attendance date is required.");
      return;
    }
    try {
      const query = new URLSearchParams({ classId, date });
      if (sectionId) query.set("sectionId", sectionId);
      setSheet(await api<Sheet>(`/attendance/students?${query.toString()}`));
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
      current
        ? { ...current, holiday: true, rows: current.rows.map((row) => ({ ...row, status: "holiday" })) }
        : current,
    );
  }

  async function save() {
    if (!sheet) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await api<{ message: string }>("/attendance/students", {
        method: "POST",
        body: JSON.stringify({
          classId: sheet.classId,
          sectionId: sheet.sectionId,
          date: sheet.date,
          marks: sheet.rows.map((row) => ({ personId: row.personId, status: row.status, note: row.note })),
        }),
      });
      setMessage(result.message);
      setSheet({ ...sheet, rows: sheet.rows.map((row) => ({ ...row, saved: true })) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save attendance");
    } finally {
      setSaving(false);
    }
  }

  if (own) {
    const multi = own.people.length > 1;
    return (
      <PageChrome icon="fa-light fa-hand" crumbs={[{ label: "Attendance" }, { label: multi ? "Children" : "My Attendance" }]}>
        <div className="print:hidden">
          <StudentPanelHead
            title={multi ? "Children’s Attendance" : "Attendance"}
            hint="Today’s status, in-time, out-time, and this month for linked students only."
          />
          {own.message ? <p className="mb-3 text-sm">{own.message}</p> : null}
          {own.people.length ? (
            <div className="mb-3 flex justify-end">
              <button className="esk-btn-primary" type="button" onClick={() => window.print()}>
                <i className="fa-light fa-print" /> Print
              </button>
            </div>
          ) : null}
          <div className="grid gap-4 lg:grid-cols-2">
            {own.people.map((person) => (
              <article key={person.name} className="esk-panel">
                <h2>{person.name}</h2>
                <p className="text-sm text-[var(--esk-muted)]">{person.className}</p>
                <p className="mt-2 text-sm">
                  {statusLabel[person.today.status] ?? person.today.status} · in {person.today.inTime && person.today.inTime !== "-" ? person.today.inTime : "—"} · out {person.today.outTime || "—"}
                </p>
                <MonthCalendar month={own.month} today={own.today} days={person.month} />
              </article>
            ))}
          </div>
          {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
        </div>
        {own.people.length ? (
          <article className="esk-report-doc hidden print:block">
            <header className="esk-letter-head">
              {institute?.logoUrl ? <img alt="" src={institute.logoUrl} /> : <i className="fa-light fa-hand text-2xl text-[var(--esk-purple)]" />}
              <div>
                <h2>Attendance summary</h2>
                <p>
                  {institute?.name ?? "School"} · {own.month}
                </p>
              </div>
            </header>
            {own.people.map((person) => (
              <section key={person.name} className="mt-4">
                <h3 className="text-base font-semibold">
                  {person.name} · {person.className}
                </h3>
                <p className="mb-2 text-sm">
                  Today {statusLabel[person.today.status] ?? person.today.status}
                  {" · "}in {person.today.inTime && person.today.inTime !== "-" ? person.today.inTime : "—"}
                  {" · "}out {person.today.outTime || "—"}
                </p>
                <table className="esk-receipt-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Status</th>
                      <th>In</th>
                      <th>Out</th>
                    </tr>
                  </thead>
                  <tbody>
                    {person.month.length === 0 ? (
                      <tr>
                        <td colSpan={4}>No marks this month.</td>
                      </tr>
                    ) : (
                      person.month.map((day) => (
                        <tr key={day.date}>
                          <td>{day.date}</td>
                          <td>{statusLabel[day.status] ?? day.status}</td>
                          <td>{day.inTime && day.inTime !== "-" ? day.inTime : "—"}</td>
                          <td>{day.outTime || "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            ))}
          </article>
        ) : null}
      </PageChrome>
    );
  }

  return (
    <section className="ms-page att-page">
      <div className="aq-top print:hidden">
        <h1>Student Attendance</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Student Attendance</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {message ? <p className="sl-note print:hidden">{message}</p> : null}

      <article className="sa-card ms-criteria print:hidden">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <div className="sa-actions">
            <Link className="sa-import" href="/admin/attendance/import">
              <i className="fa-solid fa-plus" /> Import Attendance
            </Link>
            <Link className="os-fab" href="/admin" title="Dashboard">
              <i className="fa-solid fa-house" />
            </Link>
          </div>
        </div>
        <div className="att-filters">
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
              Student Attendance
              <span>
                | Class : {sheet.className}
                {sheet.sectionName ? `, Section : ${sheet.sectionName}` : ""}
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
                                  name={`att-${row.personId}`}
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

function MonthCalendar({ month, today, days }: { month: string; today: string; days: OwnDay[] }) {
  const [year, mon] = month.split("-").map(Number);
  const count = new Date(year, mon, 0).getDate();
  const lead = new Date(year, mon - 1, 1).getDay();
  const marks = new Map(days.map((day) => [day.date, day]));
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, index) => index + 1)];
  const title = new Date(year, mon - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return (
    <div className="mt-3">
      <p className="text-sm font-medium">{title}</p>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((label) => (
          <div key={label} className="text-[var(--esk-muted)]">
            {label}
          </div>
        ))}
        {cells.map((day, index) => {
          if (!day) return <div key={`empty-${index}`} />;
          const date = `${month}-${String(day).padStart(2, "0")}`;
          const mark = marks.get(date);
          return (
            <div key={date} className={`rounded p-1 ${date === today ? "bg-[var(--esk-purple)]/10 font-semibold" : "bg-[var(--esk-sidebar)]"}`}>
              <div>{day}</div>
              {mark ? <div>{statusLabel[mark.status] ?? mark.status}</div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
