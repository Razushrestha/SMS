"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };
type Student = {
  id: string;
  registrationNo: string;
  name: string;
  classId: string;
  className: string;
  sectionId: string | null;
  rollNo?: string | null;
  academicSession: string | null;
};
type Move = { classId: string; sectionId: string };

function academicYears() {
  const year = new Date().getFullYear();
  return [year - 1, year, year + 1, year + 2].map((item) => `${item}(Jan-Dec)`);
}

function nextClassId(rooms: ClassRow[], classId: string) {
  const index = rooms.findIndex((item) => item.id === classId);
  if (index < 0 || index === rooms.length - 1) return "";
  return rooms[index + 1]?.id ?? "";
}

export default function StudentPromotePage() {
  const years = useMemo(academicYears, []);
  const [rows, setRows] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [year, setYear] = useState(years[1] ?? "");
  const [session, setSession] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [applied, setApplied] = useState<{ year: string; session: string; classId: string; sectionId: string } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [moves, setMoves] = useState<Record<string, Move>>({});
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const sections = useMemo(() => classes.find((item) => item.id === classId)?.sections ?? [], [classes, classId]);

  async function load() {
    const [data, rooms] = await Promise.all([
      api<{ rows: Student[] }>("/students/promote"),
      api<ClassRow[]>("/classes"),
    ]);
    setRows(data.rows);
    setClasses(rooms);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const visible = useMemo(() => {
    if (!applied) return [];
    return rows.filter((row) => {
      if (row.classId !== applied.classId) return false;
      if (applied.year && row.academicSession && row.academicSession !== applied.year) return false;
      if (applied.sectionId && row.sectionId && row.sectionId !== applied.sectionId) return false;
      return true;
    });
  }, [rows, applied]);

  function search() {
    setError("");
    setNote("");
    if (!year) {
      setError("Academic year is required.");
      return;
    }
    if (!session) {
      setError("Promote session is required.");
      return;
    }
    if (!classId) {
      setError("Current class is required.");
      return;
    }
    if (sections.length && !sectionId) {
      setError("Section is required.");
      return;
    }
    const nextId = nextClassId(classes, classId);
    const nextSections = classes.find((item) => item.id === nextId)?.sections ?? [];
    const found = rows.filter((row) => {
      if (row.classId !== classId) return false;
      if (year && row.academicSession && row.academicSession !== year) return false;
      if (sectionId && row.sectionId && row.sectionId !== sectionId) return false;
      return true;
    });
    setApplied({ year, session, classId, sectionId });
    setSelected(found.map((row) => row.id));
    setMoves(
      Object.fromEntries(
        found.map((row) => [
          row.id,
          {
            classId: nextId,
            sectionId: nextSections[0]?.id ?? "",
          },
        ]),
      ),
    );
  }

  function setMove(id: string, patch: Partial<Move>) {
    setMoves((current) => {
      const previous = current[id] ?? { classId: "", sectionId: "" };
      const next = { ...previous, ...patch };
      if (patch.classId !== undefined) {
        const firstSection = classes.find((item) => item.id === patch.classId)?.sections?.[0]?.id ?? "";
        next.sectionId = firstSection;
      }
      return { ...current, [id]: next };
    });
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? visible.map((row) => row.id) : []);
  }

  async function promote() {
    setError("");
    setNote("");
    if (!selected.length) {
      setError("Select students to promote.");
      return;
    }
    if (selected.some((id) => !moves[id]?.classId)) {
      setError("Choose a promote class for each selected student.");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ updated: number; skipped: number; targetClass: string }>("/students/promote", {
        method: "POST",
        body: JSON.stringify({
          academicSession: applied?.session,
          moves: selected.map((id) => ({
            studentId: id,
            classId: moves[id].classId,
            sectionId: moves[id].sectionId,
          })),
        }),
      });
      await load();
      setSelected([]);
      setApplied(null);
      if (!result.updated) setNote("Those students are already in the target class and session.");
      else {
        setNote(
          `Promoted ${result.updated} student${result.updated === 1 ? "" : "s"} to ${result.targetClass}${
            result.skipped ? `. ${result.skipped} already there.` : "."
          }`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not promote the students.");
    } finally {
      setSaving(false);
    }
  }

  const allChecked = visible.length > 0 && visible.every((row) => selected.includes(row.id));
  const currentClassName = classes.find((item) => item.id === applied?.classId)?.name ?? "";
  const currentSectionName =
    classes.find((item) => item.id === applied?.classId)?.sections?.find((item) => item.id === applied?.sectionId)?.name ?? "";

  return (
    <section className="ms-page sp-page">
      <div className="aq-top print:hidden">
        <h1>Student Promote</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Student Promote</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <article className="sa-card ms-criteria print:hidden">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="sp-filters">
          <label className="sa-field">
            <span>Academic Year *</span>
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Promote Session *</span>
            <select value={session} onChange={(event) => setSession(event.target.value)}>
              <option value="">Promote Academic Year *</option>
              {years.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Current Class *</span>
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
        </div>
        <div className="ms-search">
          <button className="sa-save" type="button" onClick={search}>
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </article>

      {applied ? (
        <article className="sa-card att-sheet">
          <div className="att-sheet-head">
            <h2>
              Student Promote
              <span>
                | Academic Year : {applied.year}
                {`, Promote Session : ${applied.session}`}
                {`, Class : ${currentClassName}`}
                {currentSectionName ? `, Section : ${currentSectionName}` : ""}
              </span>
            </h2>
          </div>
          {visible.length === 0 ? (
            <p className="sm-empty-msg att-empty">No Data Available In Table</p>
          ) : (
            <>
              <div className="esk-table-scroll">
                <table className="esk-table aq-table vb-table att-table">
                  <thead>
                    <tr>
                      <th>
                        <input type="checkbox" checked={allChecked} onChange={(event) => toggleAll(event.target.checked)} aria-label="Select all" />
                      </th>
                      <th>Admission No</th>
                      <th>Student Name</th>
                      <th>Roll Number</th>
                      <th>Current Class</th>
                      <th>Promote To Class</th>
                      <th>Promote To Section</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row) => {
                      const move = moves[row.id] ?? { classId: "", sectionId: "" };
                      const targetSections = classes.find((item) => item.id === move.classId)?.sections ?? [];
                      return (
                        <tr key={row.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selected.includes(row.id)}
                              onChange={() => toggle(row.id)}
                              aria-label={`Select ${row.name}`}
                            />
                          </td>
                          <td>{row.registrationNo}</td>
                          <td>{row.name}</td>
                          <td>{row.rollNo || "0"}</td>
                          <td>{row.className}</td>
                          <td>
                            <select value={move.classId} onChange={(event) => setMove(row.id, { classId: event.target.value })}>
                              <option value="">Select Class *</option>
                              {classes.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select value={move.sectionId} onChange={(event) => setMove(row.id, { sectionId: event.target.value })}>
                              <option value="">Select Section</option>
                              {targetSections.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="att-save">
                <button className="sa-save" type="button" disabled={saving} onClick={() => void promote()}>
                  {saving ? "Promoting…" : "Promote"}
                </button>
              </div>
            </>
          )}
        </article>
      ) : null}
    </section>
  );
}
