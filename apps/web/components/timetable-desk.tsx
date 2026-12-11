"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { ChildPicker } from "@/components/child-picker";
import { api } from "@/lib/api";
import { usePortalStudent } from "@/lib/portal-student";

export type TimetableMode =
  | "overview"
  | "create"
  | "generate"
  | "class"
  | "teacher"
  | "room"
  | "substitutions"
  | "weekdays"
  | "periods"
  | "rooms";

type Period = { id: string; name: string; startsAt: string; endsAt: string; kind?: string; status?: string; sortOrder?: number };
type Room = { id: string; name: string; roomType?: string; capacity?: number; building?: string; status?: string };
type ClassRow = { id: string; name: string };
type Subject = { id: string; name: string; classId: string };
type Teacher = { id: string; name: string; status: string };
type Slot = {
  id?: string;
  weekday: string;
  periodId: string;
  roomId: string;
  classId?: string;
  subjectId: string;
  teacherId: string;
  periodName?: string;
  startsAt?: string;
  endsAt?: string;
  roomName?: string;
  className?: string;
  subjectName?: string;
  teacherName?: string;
};

const ALL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const KINDS = [
  { value: "teaching", label: "Teaching" },
  { value: "break", label: "Break" },
  { value: "lunch", label: "Lunch" },
  { value: "assembly", label: "Assembly" },
  { value: "activity", label: "Activity" },
];
const ROOM_TYPES = [
  { value: "classroom", label: "Regular Classroom" },
  { value: "computer_lab", label: "Computer Lab" },
  { value: "science_lab", label: "Science Lab" },
  { value: "library", label: "Library" },
  { value: "other", label: "Other" },
];

const crumbs: Record<TimetableMode, string> = {
  overview: "Timetable Overview",
  create: "Create Timetable",
  generate: "Generate Timetable",
  class: "Class Timetable",
  teacher: "Teacher Timetable",
  room: "Room Timetable",
  substitutions: "Substitution & Adjustments",
  weekdays: "Weekdays",
  periods: "Periods & Breaks",
  rooms: "Classrooms",
};

function slotKey(weekday: string, periodId: string) {
  return `${weekday}|${periodId}`;
}

export function TimetableDesk({ mode }: { mode: TimetableMode }) {
  const { ready, isPortal, isParent, me, children, setMe, error: portalError } = usePortalStudent();
  const [periods, setPeriods] = useState<Period[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [weekdays, setWeekdays] = useState<string[]>(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]);
  const [classId, setClassId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [draft, setDraft] = useState<Slot[]>([]);
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [cell, setCell] = useState<{ weekday: string; periodId: string } | null>(null);
  const [form, setForm] = useState({ subjectId: "", teacherId: "", roomId: "" });
  const [loads, setLoads] = useState<Array<{ subjectId: string; teacherId: string; weekly: string; roomId: string }>>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [unscheduled, setUnscheduled] = useState<Array<{ remaining: number; reason: string }>>([]);
  const [absentId, setAbsentId] = useState("");
  const [onDate, setOnDate] = useState("");
  const [affected, setAffected] = useState<Slot[]>([]);
  const [subs, setSubs] = useState<Array<{ id: string; onDate: string; reason: string; replacementTeacherId?: string; slot: Slot | null }>>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [planName, setPlanName] = useState("Class timetable");
  const [copyFrom, setCopyFrom] = useState("Monday");
  const [copyTo, setCopyTo] = useState("Tuesday");
  const [teacherMeta, setTeacherMeta] = useState({ weekly: 0, free: 0, daily: [] as Array<{ weekday: string; periods: number }> });
  const [roomMeta, setRoomMeta] = useState({ occupied: 0, available: 0, type: "" });
  const [teacherQuery, setTeacherQuery] = useState("");
  const [overviewClass, setOverviewClass] = useState("");
  const [copyClassId, setCopyClassId] = useState("");
  const [blocked, setBlocked] = useState<Array<{ weekday: string; periodId: string }>>([]);
  const [dragKey, setDragKey] = useState("");
  const [editingPeriod, setEditingPeriod] = useState<Period | null>(null);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  async function boot() {
    const [periodRows, roomRows, classRows, staff, settings] = await Promise.all([
      api<Period[]>("/timetable/periods"),
      api<Room[]>("/timetable/rooms"),
      api<ClassRow[]>("/classes"),
      api<Teacher[]>("/employees"),
      api<{ weekdays: string[] }>("/timetable/settings"),
    ]);
    setPeriods(periodRows);
    setRooms(roomRows);
    setClasses(classRows);
    setTeachers(staff.filter((person) => person.status === "active"));
    setWeekdays(settings.weekdays?.length ? settings.weekdays : ALL_DAYS.slice(0, 5));
    if (!classId && classRows[0]) setClassId(classRows[0].id);
    if (!teacherId && staff[0]) setTeacherId(staff.find((person) => person.status === "active")?.id ?? "");
    if (!roomId && roomRows[0]) setRoomId(roomRows[0].id);
  }

  useEffect(() => {
    if (!ready || isPortal) return;
    boot().catch((err: Error) => setError(err.message));
  }, [ready, isPortal]);

  useEffect(() => {
    if (!classId) return;
    api<Subject[]>(`/subjects?classId=${classId}`).then((rows) => {
      setSubjects(rows);
      setLoads(rows.map((row) => ({ subjectId: row.id, teacherId: teachers[0]?.id ?? "", weekly: "4", roomId: rooms[0]?.id ?? "" })));
    }).catch((err: Error) => setError(err.message));
  }, [classId]);

  useEffect(() => {
    if (!ready || isPortal || mode !== "overview") return;
    api<Record<string, unknown>>("/timetable/overview")
      .then((data) => {
        setOverview(data);
        if (Array.isArray(data.slots)) setSlots(data.slots as Slot[]);
        if (Array.isArray(data.weekdays) && data.weekdays.length) setWeekdays(data.weekdays as string[]);
      })
      .catch((err: Error) => setError(err.message));
  }, [ready, isPortal, mode]);

  useEffect(() => {
    if (isPortal && me?.classId) {
      api<{ name: string; slots: Slot[] }>(`/timetable/class/${me.classId}`)
        .then((data) => setSlots(data.slots ?? []))
        .catch((err: Error) => setError(err.message));
    }
  }, [isPortal, me]);

  const teaching = periods.filter((row) => (row.kind ?? "teaching") === "teaching" && (row.status ?? "active") === "active");
  function decorate(rows: Slot[]): Slot[] {
    return rows.map((slot) => ({
      ...slot,
      subjectName: slot.subjectName || subjects.find((row) => row.id === slot.subjectId)?.name,
      teacherName: slot.teacherName || teachers.find((row) => row.id === slot.teacherId)?.name,
      roomName: slot.roomName || rooms.find((row) => row.id === slot.roomId)?.name,
      className: slot.className || classes.find((row) => row.id === slot.classId)?.name,
      periodName: slot.periodName || periods.find((row) => row.id === slot.periodId)?.name,
      startsAt: slot.startsAt || periods.find((row) => row.id === slot.periodId)?.startsAt,
      endsAt: slot.endsAt || periods.find((row) => row.id === slot.periodId)?.endsAt,
    }));
  }
  const map = useMemo(() => {
    const next = new Map<string, Slot>();
    const rows = decorate(draft.length ? draft : slots).filter((slot) => !overviewClass || slot.classId === overviewClass || mode !== "overview");
    for (const slot of rows) next.set(slotKey(slot.weekday, slot.periodId), slot);
    return next;
  }, [draft, slots, subjects, teachers, rooms, classes, periods, overviewClass, mode]);

  async function loadClassGrid(id = classId) {
    if (!id) return;
    const data = await api<{ slots: Slot[]; plan?: { payload: Slot[]; name: string; status: string } }>(`/timetable/class/${id}`);
    setSlots(decorate(data.slots ?? []));
    setDraft(decorate(data.plan?.status === "draft" && data.plan.payload?.length ? data.plan.payload : data.slots ?? []));
    if (data.plan?.name) setPlanName(data.plan.name);
  }

  async function loadTeacherGrid(id = teacherId) {
    if (!id) return;
    const data = await api<{ slots: Slot[]; weekly: number; free: number; daily: Array<{ weekday: string; periods: number }> }>(`/timetable/teacher/${id}`);
    setSlots(data.slots ?? []);
    setDraft([]);
    setTeacherMeta({ weekly: data.weekly ?? 0, free: data.free ?? 0, daily: data.daily ?? [] });
  }

  async function loadRoomGrid(id = roomId) {
    if (!id) return;
    const data = await api<{ slots: Slot[]; occupied: number; available: number; room?: Room }>(`/timetable/room/${id}`);
    setSlots(data.slots ?? []);
    setDraft([]);
    setRoomMeta({ occupied: data.occupied ?? 0, available: data.available ?? 0, type: data.room?.roomType ?? "" });
  }

  useEffect(() => {
    if (isPortal || !classId) return;
    if (mode === "create" || mode === "class" || mode === "generate") {
      loadClassGrid(classId).catch((err: Error) => setError(err.message));
    }
  }, [classId, mode, isPortal]);

  useEffect(() => {
    if (mode === "teacher" && teacherId) loadTeacherGrid(teacherId).catch((err: Error) => setError(err.message));
  }, [mode, teacherId]);

  useEffect(() => {
    if (mode === "room" && roomId) loadRoomGrid(roomId).catch((err: Error) => setError(err.message));
  }, [mode, roomId]);

  useEffect(() => {
    if ((mode !== "generate" && mode !== "teacher") || !teacherId) return;
    api<{ blocked: Array<{ weekday: string; periodId: string }> }>(`/timetable/availability?teacherId=${teacherId}`)
      .then((data) => setBlocked(data.blocked ?? []))
      .catch((err: Error) => setError(err.message));
  }, [mode, teacherId]);

  function openCell(weekday: string, periodId: string) {
    const existing = map.get(slotKey(weekday, periodId));
    setCell({ weekday, periodId });
    setForm({
      subjectId: existing?.subjectId ?? subjects[0]?.id ?? "",
      teacherId: existing?.teacherId ?? teachers[0]?.id ?? "",
      roomId: existing?.roomId ?? rooms[0]?.id ?? "",
    });
  }

  function applyCell() {
    if (!cell || !classId) return;
    const period = periods.find((row) => row.id === cell.periodId);
    const subject = subjects.find((row) => row.id === form.subjectId);
    const teacher = teachers.find((row) => row.id === form.teacherId);
    const room = rooms.find((row) => row.id === form.roomId);
    const next: Slot = {
      weekday: cell.weekday,
      periodId: cell.periodId,
      classId,
      subjectId: form.subjectId,
      teacherId: form.teacherId,
      roomId: form.roomId,
      periodName: period?.name,
      startsAt: period?.startsAt,
      endsAt: period?.endsAt,
      subjectName: subject?.name,
      teacherName: teacher?.name,
      roomName: room?.name,
      className: classes.find((row) => row.id === classId)?.name,
    };
    setDraft((current) => {
      const rest = (current.length ? current : slots).filter((slot) => slotKey(slot.weekday, slot.periodId) !== slotKey(cell.weekday, cell.periodId));
      return [...rest, next];
    });
    setCell(null);
  }

  function clearCell() {
    if (!cell) return;
    setDraft((current) => (current.length ? current : slots).filter((slot) => slotKey(slot.weekday, slot.periodId) !== slotKey(cell.weekday, cell.periodId)));
    setCell(null);
  }

  async function saveDraft() {
    setBusy(true);
    setError("");
    try {
      await api("/timetable/plans", { method: "POST", body: JSON.stringify({ classId, name: planName, payload: draft.length ? draft : slots }) });
      setNote("Draft saved. Students cannot see it until you publish.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save draft");
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!confirm("Publish this timetable? Students and teachers will see it.")) return;
    setBusy(true);
    setError("");
    try {
      await api("/timetable/publish", { method: "POST", body: JSON.stringify({ classId, name: planName, payload: draft.length ? draft : slots }) });
      setNote("Timetable published.");
      await loadClassGrid();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish");
    } finally {
      setBusy(false);
    }
  }

  async function generate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setWarnings([]);
    try {
      const result = await api<{ slots: Slot[]; warnings: string[]; unscheduled: Array<{ remaining: number; reason: string }> }>("/timetable/generate", {
        method: "POST",
        body: JSON.stringify({ classId, name: planName, loads: loads.map((row) => ({ ...row, weekly: Number(row.weekly) })) }),
      });
      setDraft(decorate(result.slots ?? []));
      setWarnings(result.warnings ?? []);
      setUnscheduled(result.unscheduled ?? []);
      setNote("Generated a draft. Review clashes, then publish.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate");
    } finally {
      setBusy(false);
    }
  }

  async function copyDay(from: string, to: string) {
    const source = (draft.length ? draft : slots).filter((slot) => slot.weekday === from);
    setDraft((current) => {
      const rest = (current.length ? current : slots).filter((slot) => slot.weekday !== to);
      return [...rest, ...source.map((slot) => ({ ...slot, weekday: to, id: undefined }))];
    });
    setNote(`Copied ${from} onto ${to}. Save or publish to keep it.`);
  }

  function exportCsv(filename: string, rows: Slot[]) {
    const header = "Day,Period,Time,Subject,Teacher,Classroom,Class";
    const body = rows.map((slot) => [slot.weekday, slot.periodName, `${slot.startsAt ?? ""}-${slot.endsAt ?? ""}`, slot.subjectName, slot.teacherName, slot.roomName, slot.className].join(",")).join("\n");
    const blob = new Blob([`${header}\n${body}`], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function saveWeekdays(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await api("/timetable/settings", { method: "PATCH", body: JSON.stringify({ weekdays }) });
      setNote("Working days saved. Non-working days cannot be scheduled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save weekdays");
    }
  }

  async function savePeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api("/timetable/periods", { method: "POST", body: JSON.stringify(data) });
      event.currentTarget.reset();
      setPeriods(await api<Period[]>("/timetable/periods"));
      setNote("Period saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save period");
    }
  }

  async function saveRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api("/timetable/rooms", { method: "POST", body: JSON.stringify(data) });
      event.currentTarget.reset();
      setRooms(await api<Room[]>("/timetable/rooms"));
      setNote("Classroom saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save classroom");
    }
  }

  async function loadAffected() {
    if (!absentId || !onDate) return;
    const data = await api<{ slots: Slot[] }>(`/timetable/substitutions/affected?teacherId=${absentId}&date=${onDate}`);
    setAffected(data.slots ?? []);
    setSubs(await api("/timetable/substitutions?date=" + onDate));
  }

  async function assignSub(slot: Slot, replacementTeacherId: string, reason: string) {
    await api("/timetable/substitutions", {
      method: "POST",
      body: JSON.stringify({ slotId: slot.id, replacementTeacherId, onDate, reason }),
    });
    setNote("Substitution saved. The original timetable is unchanged.");
    await loadAffected();
  }

  const totals = (overview?.totals ?? {}) as Record<string, number>;
  const classSummary = (overview?.classes ?? []) as Array<{ id: string; name: string; scheduled: number; capacity: number }>;
  const workload = (overview?.workload ?? []) as Array<{ id: string; name: string; periods: number }>;
  const conflicts = (overview?.conflicts ?? []) as string[];
  const recent = (overview?.recent ?? []) as Array<{ id: string; name: string; status: string }>;

  function moveSlot(from: string, to: string) {
    if (from === to) return;
    const [fromDay, fromPeriod] = from.split("|") as [string, string];
    const [toDay, toPeriod] = to.split("|") as [string, string];
    if (!fromDay || !fromPeriod || !toDay || !toPeriod) return;
    setDraft((current) => {
      const rows = current.length ? [...current] : [...slots];
      const moving = rows.find((slot) => slotKey(slot.weekday, slot.periodId) === from);
      if (!moving) return rows;
      const rest = rows.filter((slot) => slotKey(slot.weekday, slot.periodId) !== from && slotKey(slot.weekday, slot.periodId) !== to);
      const target = rows.find((slot) => slotKey(slot.weekday, slot.periodId) === to);
      const next = [...rest, { ...moving, weekday: toDay, periodId: toPeriod, id: undefined }];
      if (target) next.push({ ...target, weekday: fromDay, periodId: fromPeriod, id: undefined });
      return next;
    });
    setNote("Moved the period. Save or publish to keep the change.");
  }

  async function saveAvailability() {
    if (!teacherId) return;
    await api("/timetable/availability", { method: "PUT", body: JSON.stringify({ teacherId, blocked }) });
    setNote("Teacher availability saved. The generator will skip blocked periods.");
  }

  async function duplicateInto() {
    if (!copyClassId) return;
    const result = await api<{ slots: Slot[]; warnings: string[] }>("/timetable/duplicate", {
      method: "POST",
      body: JSON.stringify({ fromClassId: classId, toClassId: copyClassId, name: `${planName} copy` }),
    });
    setWarnings(result.warnings ?? []);
    setNote("Copied into the target class as a draft. Open that class to review and publish.");
  }

  function grid(readOnly = false) {
    return (
      <div className="tt-grid-wrap">
        <table className="tt-grid">
          <thead>
            <tr>
              <th>Period</th>
              {weekdays.map((day) => <th key={day}>{day}</th>)}
            </tr>
          </thead>
          <tbody>
            {periods.filter((row) => (row.status ?? "active") === "active").map((period) => (
              <tr key={period.id} className={period.kind !== "teaching" ? "tt-break" : ""}>
                <th>
                  <strong>{period.name}</strong>
                  <span>{period.startsAt}–{period.endsAt}</span>
                  {period.kind && period.kind !== "teaching" ? <em>{period.kind}</em> : null}
                </th>
                {weekdays.map((day) => {
                  const key = slotKey(day, period.id);
                  const slot = map.get(key);
                  if (period.kind && period.kind !== "teaching") {
                    return <td key={day} className="tt-muted">{period.kind}</td>;
                  }
                  return (
                    <td
                      key={day}
                      onDragOver={(event) => {
                        if (!readOnly) event.preventDefault();
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        if (!readOnly && dragKey) moveSlot(dragKey, key);
                        setDragKey("");
                      }}
                    >
                      <button
                        type="button"
                        className={`tt-cell${slot ? " on" : ""}`}
                        draggable={!readOnly && Boolean(slot)}
                        onDragStart={() => setDragKey(key)}
                        onClick={() => !readOnly && openCell(day, period.id)}
                      >
                        {slot ? (
                          <>
                            <strong>{slot.subjectName}</strong>
                            <span>{slot.teacherName}</span>
                            <span>{slot.roomName}</span>
                          </>
                        ) : (
                          <em>{readOnly ? "Free" : "Add"}</em>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (isPortal) {
    return (
      <PageChrome icon="fa-light fa-calendar" crumbs={[{ label: isParent ? "Timetable" : "My Timetable" }]}>
        <StudentPanelHead title={isParent ? "Class timetable" : "My Timetable"} hint="Published weekly periods for your class." />
        {isParent ? <ChildPicker options={children} selected={me} onSelect={setMe} /> : null}
        {error || portalError ? <p className="sl-error">{error || portalError}</p> : null}
        {slots.length ? (
          <div className="print:hidden" style={{ marginBottom: 12 }}>
            <button className="esk-btn-primary" type="button" onClick={() => window.print()}>Print</button>
          </div>
        ) : (
          <div className="esk-empty"><h5>No published timetable yet.</h5></div>
        )}
        {slots.length ? grid(true) : null}
      </PageChrome>
    );
  }

  return (
    <PageChrome icon="fa-light fa-calendar" crumbs={[{ label: "Timetable", href: "/admin/timetable" }, { label: crumbs[mode] }]}>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      {mode === "overview" ? (
        <div className="tt-overview">
          <div className="tt-stats">
            {[
              ["Active classes", totals.classes],
              ["Teachers", totals.teachers],
              ["Subjects", totals.subjects],
              ["Classrooms", totals.classrooms],
              ["Scheduled periods", totals.scheduled],
              ["Unassigned periods", totals.unassigned],
              ["Conflicts", totals.conflicts],
            ].map(([label, value]) => (
              <article key={String(label)}>
                <strong>{value ?? 0}</strong>
                <span>{label}</span>
              </article>
            ))}
          </div>
          <div className="tt-quick print:hidden">
            <Link className="esk-btn-primary" href="/admin/timetable/create">Create timetable</Link>
            <Link className="esk-btn-ghost" href="/admin/timetable/generate">Generate timetable</Link>
            <Link className="esk-btn-ghost" href="/admin/timetable/substitutions">Substitutions</Link>
            <label>Class
              <select value={overviewClass} onChange={(event) => setOverviewClass(event.target.value)}>
                <option value="">All classes</option>
                {classes.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </label>
          </div>
          {conflicts.length ? (
            <div className="tt-warn">
              <h3>Conflicts</h3>
              <ul>{conflicts.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          ) : null}
          <div className="tt-split">
            <section>
              <h3>Class coverage</h3>
              {classSummary.map((row) => (
                <p key={row.id}><strong>{row.name}</strong> {row.scheduled}/{row.capacity} periods</p>
              ))}
            </section>
            <section>
              <h3>Teacher workload</h3>
              {workload.map((row) => (
                <p key={row.id}><strong>{row.name}</strong> {row.periods} periods / week</p>
              ))}
            </section>
            <section>
              <h3>Recently updated</h3>
              {recent.map((row) => (
                <p key={row.id}><strong>{row.name}</strong> {row.status}</p>
              ))}
            </section>
          </div>
          {grid(true)}
        </div>
      ) : null}

      {mode === "weekdays" ? (
        <form className="tt-card" onSubmit={saveWeekdays}>
          <h3>Working days</h3>
          <p>Disabled days cannot receive timetable slots.</p>
          <div className="esk-tt-days">
            {ALL_DAYS.map((day) => (
              <label key={day} className={`esk-tt-day ${weekdays.includes(day) ? "active" : ""}`}>
                <input
                  type="checkbox"
                  checked={weekdays.includes(day)}
                  onChange={() => setWeekdays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])}
                />
                {day}
              </label>
            ))}
          </div>
          <button className="esk-btn-primary" type="submit">Save working days</button>
        </form>
      ) : null}

      {mode === "periods" ? (
        <div className="tt-card">
          <h3>Periods & breaks</h3>
          <form className="tt-form" onSubmit={savePeriod}>
            <label>Name<input name="name" required placeholder="Period 1" /></label>
            <label>Start<input name="startsAt" type="time" required /></label>
            <label>End<input name="endsAt" type="time" required /></label>
            <label>Type
              <select name="kind" defaultValue="teaching">
                {KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
              </select>
            </label>
            <button className="esk-btn-primary" type="submit">Add period</button>
          </form>
          <div className="esk-tt-list">
            {periods.map((period) => (
              <div key={period.id} className="esk-tt-row">
                {editingPeriod?.id === period.id ? (
                  <form className="tt-form" onSubmit={(event) => {
                    event.preventDefault();
                    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
                    void api(`/timetable/periods/${period.id}`, { method: "PATCH", body: JSON.stringify(data) }).then(() => { setEditingPeriod(null); return boot(); });
                  }}>
                    <input name="name" defaultValue={period.name} required />
                    <input name="startsAt" type="time" defaultValue={period.startsAt} required />
                    <input name="endsAt" type="time" defaultValue={period.endsAt} required />
                    <select name="kind" defaultValue={period.kind ?? "teaching"}>{KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</select>
                    <select name="status" defaultValue={period.status ?? "active"}><option value="active">Active</option><option value="inactive">Inactive</option></select>
                    <button className="esk-btn-primary" type="submit">Update</button>
                    <button type="button" onClick={() => setEditingPeriod(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <strong>{period.name}</strong>
                    <span>{period.startsAt}–{period.endsAt} · {period.kind} · {period.status}</span>
                    <button type="button" onClick={() => setEditingPeriod(period)}>Edit</button>
                    <button type="button" onClick={() => api(`/timetable/periods/${period.id}`, { method: "PATCH", body: JSON.stringify({ sortOrder: Math.max(1, (period.sortOrder ?? 1) - 1) }) }).then(() => boot())}>Up</button>
                    <button type="button" onClick={() => api(`/timetable/periods/${period.id}`, { method: "PATCH", body: JSON.stringify({ sortOrder: (period.sortOrder ?? 1) + 1 }) }).then(() => boot())}>Down</button>
                    <button type="button" onClick={() => { if (confirm("Delete this period?")) void api(`/timetable/periods/${period.id}`, { method: "DELETE" }).then(() => boot()); }}>Delete</button>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {mode === "rooms" ? (
        <div className="tt-card">
          <h3>Classrooms</h3>
          <form className="tt-form" onSubmit={saveRoom}>
            <label>Name<input name="name" required placeholder="Room 1" /></label>
            <label>Type
              <select name="roomType" defaultValue="classroom">
                {ROOM_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label>Capacity<input name="capacity" type="number" min="0" defaultValue="0" /></label>
            <label>Building / block<input name="building" placeholder="Block A" /></label>
            <button className="esk-btn-primary" type="submit">Add classroom</button>
          </form>
          <div className="esk-tt-list">
            {rooms.map((room) => (
              <div key={room.id} className="esk-tt-row">
                {editingRoom?.id === room.id ? (
                  <form className="tt-form" onSubmit={(event) => {
                    event.preventDefault();
                    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
                    void api(`/timetable/rooms/${room.id}`, { method: "PATCH", body: JSON.stringify(data) }).then(() => { setEditingRoom(null); return boot(); });
                  }}>
                    <input name="name" defaultValue={room.name} required />
                    <select name="roomType" defaultValue={room.roomType ?? "classroom"}>{ROOM_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                    <input name="capacity" type="number" min="0" defaultValue={room.capacity ?? 0} />
                    <input name="building" defaultValue={room.building ?? ""} />
                    <select name="status" defaultValue={room.status ?? "active"}><option value="active">Active</option><option value="inactive">Inactive</option></select>
                    <button className="esk-btn-primary" type="submit">Update</button>
                    <button type="button" onClick={() => setEditingRoom(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <strong>{room.name}</strong>
                    <span>{ROOM_TYPES.find((item) => item.value === room.roomType)?.label} · cap {room.capacity} · {room.building || "—"} · {room.status}</span>
                    <button type="button" onClick={() => setEditingRoom(room)}>Edit</button>
                    <button type="button" onClick={() => { if (confirm("Delete this classroom?")) void api(`/timetable/rooms/${room.id}`, { method: "DELETE" }).then(() => boot()); }}>Delete</button>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {mode === "create" || mode === "class" || mode === "generate" ? (
        <div className="tt-toolbar print:hidden">
          <label>Class
            <select value={classId} onChange={(event) => setClassId(event.target.value)}>
              {classes.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>
          {mode !== "class" ? (
            <label>Timetable name
              <input value={planName} onChange={(event) => setPlanName(event.target.value)} />
            </label>
          ) : null}
        </div>
      ) : null}

      {mode === "generate" ? (
        <form className="tt-card print:hidden" onSubmit={generate}>
          <h3>Subject frequency</h3>
          <p>The generator respects teacher, class, room, break, and working-day rules. Unplaced loads are listed instead of being ignored.</p>
          {loads.map((row, index) => (
            <div className="tt-form" key={row.subjectId}>
              <label>Subject
                <select value={row.subjectId} onChange={(event) => setLoads((current) => current.map((item, i) => i === index ? { ...item, subjectId: event.target.value } : item))}>
                  {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
                </select>
              </label>
              <label>Teacher
                <select value={row.teacherId} onChange={(event) => setLoads((current) => current.map((item, i) => i === index ? { ...item, teacherId: event.target.value } : item))}>
                  {teachers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
              </label>
              <label>Weekly periods
                <input type="number" min="1" max="20" value={row.weekly} onChange={(event) => setLoads((current) => current.map((item, i) => i === index ? { ...item, weekly: event.target.value } : item))} />
              </label>
              <label>Preferred room
                <select value={row.roomId} onChange={(event) => setLoads((current) => current.map((item, i) => i === index ? { ...item, roomId: event.target.value } : item))}>
                  {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
                </select>
              </label>
            </div>
          ))}
          <button className="esk-btn-primary" type="submit" disabled={busy}>Generate timetable</button>
          {warnings.map((item) => <p key={item} className="tt-warn-line">{item}</p>)}
          {unscheduled.map((item, index) => <p key={index} className="tt-warn-line">{item.reason}</p>)}
        </form>
      ) : null}

      {mode === "generate" && teacherId ? (
        <div className="tt-card print:hidden">
          <h3>Teacher unavailable periods</h3>
          <p>Marked cells are skipped for the selected teacher during generation.</p>
          <label>Teacher
            <select value={teacherId} onChange={(event) => setTeacherId(event.target.value)}>
              {teachers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </label>
          <div className="tt-form">
            {weekdays.flatMap((day) => teaching.map((period) => {
              const on = blocked.some((row) => row.weekday === day && row.periodId === period.id);
              return (
                <label key={`${day}-${period.id}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setBlocked((current) => on
                      ? current.filter((row) => !(row.weekday === day && row.periodId === period.id))
                      : [...current, { weekday: day, periodId: period.id }])}
                  />
                  {day.slice(0, 3)} {period.name}
                </label>
              );
            }))}
          </div>
          <button className="esk-btn-primary" type="button" onClick={() => void saveAvailability().catch((err: Error) => setError(err.message))}>Save availability</button>
        </div>
      ) : null}

      {mode === "teacher" ? (
        <div className="tt-toolbar print:hidden">
          <label>Search
            <input value={teacherQuery} onChange={(event) => setTeacherQuery(event.target.value)} placeholder="Teacher name" />
          </label>
          <label>Teacher
            <select value={teacherId} onChange={(event) => setTeacherId(event.target.value)}>
              {teachers.filter((person) => person.name.toLowerCase().includes(teacherQuery.trim().toLowerCase())).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </label>
          <p className="tt-card" style={{ margin: 0 }}><strong>{teacherMeta.weekly}</strong> teaching periods · {teacherMeta.free} free · {teacherMeta.daily.map((row) => `${row.weekday.slice(0, 3)} ${row.periods}`).join(" · ")}</p>
        </div>
      ) : null}

      {mode === "room" ? (
        <div className="tt-toolbar print:hidden">
          <label>Classroom
            <select value={roomId} onChange={(event) => setRoomId(event.target.value)}>
              {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
            </select>
          </label>
          <p className="tt-card" style={{ margin: 0 }}>{roomMeta.type || "classroom"} · {roomMeta.occupied} occupied · {roomMeta.available} free periods</p>
        </div>
      ) : null}

      {["create", "generate", "class", "teacher", "room"].includes(mode) ? (
        <>
          {mode === "create" || mode === "generate" || mode === "class" ? (
            <div className="tt-actions print:hidden">
              <button className="esk-btn-ghost" type="button" disabled={busy} onClick={() => void saveDraft()}>Save as draft</button>
              <button className="esk-btn-primary" type="button" disabled={busy} onClick={() => void publish()}>Publish timetable</button>
              <label>Copy from
                <select value={copyFrom} onChange={(event) => setCopyFrom(event.target.value)}>
                  {weekdays.map((day) => <option key={day}>{day}</option>)}
                </select>
              </label>
              <label>Copy to
                <select value={copyTo} onChange={(event) => setCopyTo(event.target.value)}>
                  {weekdays.map((day) => <option key={day}>{day}</option>)}
                </select>
              </label>
              <button className="esk-btn-ghost" type="button" onClick={() => copyDay(copyFrom, copyTo)}>Copy day</button>
              <button className="esk-btn-ghost" type="button" onClick={() => {
                const source = draft.length ? draft : slots;
                setDraft(weekdays.flatMap((day) => source.filter((slot) => slot.weekday === copyFrom).map((slot) => ({ ...slot, weekday: day, id: undefined }))));
                setNote("Copied the selected day across the working week. Save or publish to keep it.");
              }}>Copy day across week</button>
              <button className="esk-btn-ghost" type="button" onClick={() => window.print()}>Print / PDF</button>
              <button className="esk-btn-ghost" type="button" onClick={() => exportCsv(`${mode}-timetable.csv`, draft.length ? draft : slots)}>Export Excel (CSV)</button>
              <button className="esk-btn-ghost" type="button" onClick={() => {
                if (!confirm("Archive this class timetable plan?")) return;
                void api("/timetable/archive", { method: "POST", body: JSON.stringify({ classId }) }).then(() => setNote("Plan archived. Published slots stay until you publish again."));
              }}>Archive plan</button>
              <label>Copy to class
                <select value={copyClassId} onChange={(event) => setCopyClassId(event.target.value)}>
                  <option value="">Select class</option>
                  {classes.filter((row) => row.id !== classId).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                </select>
              </label>
              <button className="esk-btn-ghost" type="button" onClick={() => void duplicateInto().catch((err: Error) => setError(err.message))}>Duplicate timetable</button>
            </div>
          ) : (
            <div className="tt-actions print:hidden">
              <button className="esk-btn-primary" type="button" onClick={() => window.print()}>Print / PDF</button>
              <button className="esk-btn-ghost" type="button" onClick={() => exportCsv(`${mode}-timetable.csv`, slots)}>Export Excel (CSV)</button>
            </div>
          )}
          {grid(mode === "teacher" || mode === "room")}
        </>
      ) : null}

      {mode === "substitutions" ? (
        <div className="tt-card">
          <h3>Substitution & adjustments</h3>
          <p>The published timetable stays in place. Substitutions are recorded separately for a date.</p>
          <div className="tt-form">
            <label>Absent teacher
              <select value={absentId} onChange={(event) => setAbsentId(event.target.value)}>
                <option value="">Select</option>
                {teachers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label>Date<input type="date" value={onDate} onChange={(event) => setOnDate(event.target.value)} /></label>
            <button className="esk-btn-primary" type="button" onClick={() => void loadAffected().catch((err: Error) => setError(err.message))}>Find periods</button>
          </div>
          {affected.map((slot) => (
            <form
              key={slot.id}
              className="tt-form"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void assignSub(slot, String(data.get("replacementTeacherId")), String(data.get("reason") ?? "")).catch((err: Error) => setError(err.message));
              }}
            >
              <p><strong>{slot.weekday} {slot.periodName}</strong> · {slot.className} · {slot.subjectName}</p>
              <label>Replacement
                <select name="replacementTeacherId" required>
                  {teachers.filter((person) => person.id !== absentId).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
              </label>
              <label>Reason<input name="reason" placeholder="Leave / training" /></label>
              <button className="esk-btn-primary" type="submit">Save substitution</button>
            </form>
          ))}
          {subs.map((row) => (
            <div key={row.id} className="esk-tt-row">
              <strong>{row.onDate}</strong>
              <span>{row.slot?.className} {row.slot?.periodName} · {teachers.find((person) => person.id === row.replacementTeacherId)?.name ?? "Replacement"} · {row.reason || "No reason"}</span>
              <button type="button" onClick={() => api(`/timetable/substitutions/${row.id}`, { method: "DELETE" }).then(() => loadAffected())}>Remove</button>
            </div>
          ))}
        </div>
      ) : null}

      {cell ? (
        <div className="af-modal" role="dialog">
          <div>
            <h2>{cell.weekday} · {periods.find((row) => row.id === cell.periodId)?.name}</h2>
            <p>{periods.find((row) => row.id === cell.periodId)?.startsAt}–{periods.find((row) => row.id === cell.periodId)?.endsAt}</p>
            <label className="af-field"><span>Subject</span>
              <select value={form.subjectId} onChange={(event) => setForm({ ...form, subjectId: event.target.value })}>
                {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
              </select>
            </label>
            <label className="af-field"><span>Teacher</span>
              <select value={form.teacherId} onChange={(event) => setForm({ ...form, teacherId: event.target.value })}>
                {teachers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label className="af-field"><span>Classroom</span>
              <select value={form.roomId} onChange={(event) => setForm({ ...form, roomId: event.target.value })}>
                {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
              </select>
            </label>
            <div className="tt-actions">
              <button className="esk-btn-primary" type="button" onClick={applyCell}>Save cell</button>
              <button className="esk-btn-ghost" type="button" onClick={clearCell}>Clear</button>
              <button className="esk-btn-ghost" type="button" onClick={() => setCell(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </PageChrome>
  );
}
