"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";

type Option = SectionOption;
type Period = { id: string; name: string; kind: string; status: string; startsAt: string; endsAt: string };
type Employee = { id: string; name: string; status: string };
type Slot = {
  id: string;
  weekday: string;
  periodId: string;
  periodName: string;
  startsAt: string;
  endsAt: string;
  subjectName: string;
  teacherName: string;
  roomName: string;
  roomId: string;
  subjectId: string;
  teacherId: string;
};
type ClassTimetable = { weekdays: string[]; periods: Period[]; slots: Slot[] };

const emptyAdd = { weekday: "", periodId: "", subjectId: "", teacherId: "", roomId: "" };

function ClassRoutineCreateInner() {
  const params = useSearchParams();
  const opened = useRef(false);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<Option[]>([]);
  const [classId, setClassId] = useState(params.get("classId") ?? "");
  const [sectionId, setSectionId] = useState(params.get("sectionId") ?? "");
  const [weekdays, setWeekdays] = useState<string[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [teachers, setTeachers] = useState<Employee[]>([]);
  const [rooms, setRooms] = useState<Option[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [add, setAdd] = useState(emptyAdd);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<Option[]>("/classes"), api<Option[]>("/sections")])
      .then(([classRows, sectionRows]) => {
        setClasses(classRows);
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  function onClassChange(value: string) {
    setClassId(value);
    setSectionId("");
    setSearched(false);
    setSlots([]);
  }

  async function loadRoutine(nextClassId: string, nextSectionId: string) {
    const [board, subjectRows, assigned, people, roomRows] = await Promise.all([
      api<ClassTimetable>(`/timetable/class/${nextClassId}?sectionId=${nextSectionId}`),
      api<Option[]>(`/subjects?classId=${nextClassId}`),
      api<Array<{ classSubjectId: string | null; name: string }>>(
        `/assigned-subjects?classId=${nextClassId}&sectionId=${nextSectionId}`,
      ),
      api<Employee[]>("/employees"),
      api<Option[]>("/timetable/rooms"),
    ]);
    setWeekdays(board.weekdays);
    setPeriods(board.periods.filter((row) => row.kind === "teaching" && row.status !== "inactive"));
    setSlots(board.slots);
    const assignedSubjects = assigned
      .map((row) => ({ id: row.classSubjectId ?? "", name: row.name }))
      .filter((row) => row.id);
    const subjectOptions = assignedSubjects.length ? assignedSubjects : subjectRows;
    setSubjects(subjectOptions);
    setTeachers(people.filter((person) => person.status !== "inactive"));
    setRooms(roomRows);
    setAdd({
      ...emptyAdd,
      weekday: board.weekdays[0] ?? "",
      periodId: board.periods.find((row) => row.kind === "teaching" && row.status !== "inactive")?.id ?? "",
      subjectId: subjectOptions[0]?.id ?? "",
      teacherId: people.find((person) => person.status !== "inactive")?.id ?? "",
      roomId: roomRows[0]?.id ?? "",
    });
  }

  useEffect(() => {
    const nextClassId = params.get("classId") ?? "";
    const nextSectionId = params.get("sectionId") ?? "";
    if (!nextClassId || !nextSectionId || opened.current) return;
    opened.current = true;
    setBusy(true);
    loadRoutine(nextClassId, nextSectionId)
      .then(() => setSearched(true))
      .catch((err: Error) => {
        setError(err.message);
        setSearched(false);
      })
      .finally(() => setBusy(false));
  }, [params]);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!classId || !sectionId) {
      setError("Class and section are required.");
      setSearched(false);
      return;
    }
    setBusy(true);
    try {
      await loadRoutine(classId, sectionId);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the class routine.");
      setSearched(false);
    } finally {
      setBusy(false);
    }
  }

  async function onAdd(event: FormEvent) {
    event.preventDefault();
    if (!classId) return;
    setBusy(true);
    setError("");
    try {
      await api("/timetable/slots", { method: "POST", body: JSON.stringify({ ...add, classId, sectionId }) });
      await loadRoutine(classId, sectionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the period.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/timetable/slots/${id}`, { method: "DELETE" });
      setSlots((current) => current.filter((row) => row.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the period.");
    } finally {
      setBusy(false);
    }
  }

  async function onSave() {
    if (!searched || !classId) return;
    setBusy(true);
    setError("");
    try {
      await api("/timetable/plans", {
        method: "POST",
        body: JSON.stringify({
          classId,
          name: "Class routine",
          payload: slots.map((row) => ({
            weekday: row.weekday,
            periodId: row.periodId,
            roomId: row.roomId,
            subjectId: row.subjectId,
            teacherId: row.teacherId,
            sectionId,
          })),
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the class routine.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page os-page crn-page asg-page">
      <div className="aq-top">
        <h1>Class Routine Create</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <Link href="/admin/academics/class-routine">Class Routine</Link>
          <span>|</span>
          <strong>Class Routine Create</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <form className="aq-card gc-card os-card asg-card" onSubmit={onSearch}>
        <div className="asg-head">
          <h2>Select Criteria</h2>
          <Link className="asg-add" href="/admin/academics/class-routine">
            <i className="fa-solid fa-list" /> Class Routine List
          </Link>
        </div>
        <div className="gc-grid asg-grid">
          <label>
            <span className="vb-label">
              Class <i>*</i>
            </span>
            <select className={control} value={classId} onChange={(event) => onClassChange(event.target.value)} required>
              <option value="">Select Class *</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Section <i>*</i>
            </span>
            <select
              className={control}
              value={sectionId}
              onChange={(event) => setSectionId(event.target.value)}
              disabled={!classId}
              required
            >
              <option value="">{classId ? "Select Section *" : "Select Class first"}</option>
              {sectionsForClass(classes, classId, sections).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="esk-btn-primary gc-search" type="submit" disabled={busy}>
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <button className="os-fab" type="button" onClick={() => void onSave()} disabled={!searched || busy} title="Save">
          <i className="fa-solid fa-floppy-disk" />
        </button>
      </form>

      {searched ? (
        <div className="vb-list aq-card gc-results">
          <div className="gc-print-bar">
            <h2>Class Routine</h2>
            <p className="os-count">
              {slots.length} period{slots.length === 1 ? "" : "s"}
            </p>
          </div>
          <form className="crn-add" onSubmit={(event) => void onAdd(event)}>
            <select className={control} value={add.weekday} onChange={(event) => setAdd((current) => ({ ...current, weekday: event.target.value }))} required>
              {weekdays.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
            <select className={control} value={add.periodId} onChange={(event) => setAdd((current) => ({ ...current, periodId: event.target.value }))} required>
              {periods.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name} ({row.startsAt}–{row.endsAt})
                </option>
              ))}
            </select>
            <select className={control} value={add.subjectId} onChange={(event) => setAdd((current) => ({ ...current, subjectId: event.target.value }))} required>
              <option value="">Subject</option>
              {subjects.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
            <select className={control} value={add.teacherId} onChange={(event) => setAdd((current) => ({ ...current, teacherId: event.target.value }))} required>
              <option value="">Teacher</option>
              {teachers.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
            <select className={control} value={add.roomId} onChange={(event) => setAdd((current) => ({ ...current, roomId: event.target.value }))} required>
              <option value="">Room</option>
              {rooms.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
            <button className="esk-btn-primary" type="submit" disabled={busy || !periods.length || !subjects.length || !rooms.length}>
              Add
            </button>
          </form>
          {slots.length === 0 ? (
            <div className="esk-empty">
              <div>
                <i className="fa-light fa-calendar" />
              </div>
              <h5>No Routine Found</h5>
              <p>Add a period for this class and section, then save.</p>
            </div>
          ) : (
            <table className="esk-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Period</th>
                  <th>Subject</th>
                  <th>Teacher</th>
                  <th>Room</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {slots.map((row) => (
                  <tr key={row.id}>
                    <td>{row.weekday}</td>
                    <td>
                      {row.periodName}
                      <span className="crn-time">
                        {" "}
                        {row.startsAt}–{row.endsAt}
                      </span>
                    </td>
                    <td>{row.subjectName}</td>
                    <td>{row.teacherName}</td>
                    <td>{row.roomName}</td>
                    <td className="text-right">
                      <button className="esk-link-danger" type="button" onClick={() => void remove(row.id)} disabled={busy}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default function ClassRoutineCreatePage() {
  return (
    <Suspense>
      <ClassRoutineCreateInner />
    </Suspense>
  );
}
