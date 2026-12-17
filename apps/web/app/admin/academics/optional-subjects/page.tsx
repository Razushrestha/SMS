"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";

type ClassRow = ClassOption;
type Subject = { id: string; name: string; optional?: boolean };
type StudentRow = {
  id: string;
  name: string;
  registrationNo: string;
  className: string;
  fatherName: string | null;
  assigned: boolean;
};

export default function OptionalSubjectsPage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [subjectQuery, setSubjectQuery] = useState("");
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<ClassRow[]>("/classes"), api<ClassRow[]>("/sections")])
      .then(([classRows, sectionRows]) => {
        setClasses(classRows);
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!classId || !sectionId) {
      setSubjects([]);
      setSubjectId("");
      return;
    }
    Promise.all([
      api<Array<{ classSubjectId: string | null; name: string }>>(
        `/assigned-subjects?classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}`,
      ),
      api<Subject[]>(`/subjects?classId=${encodeURIComponent(classId)}`),
    ])
      .then(([assigned, classSubjects]) => {
        const byName = new Map(classSubjects.map((item) => [item.name.trim().toLowerCase(), item]));
        const fromSection = assigned
          .map((row) => {
            const match = byName.get(row.name.trim().toLowerCase());
            const id = row.classSubjectId || match?.id || "";
            return id ? { id, name: row.name } : null;
          })
          .filter((row): row is Subject => Boolean(row));
        const seen = new Set<string>();
        const list: Subject[] = [];
        for (const row of [...classSubjects, ...fromSection]) {
          if (!row.id || seen.has(row.id)) continue;
          seen.add(row.id);
          list.push({ id: row.id, name: row.name });
        }
        setSubjects(list);
        setSubjectId((current) => (list.some((item) => item.id === current) ? current : ""));
      })
      .catch((err: Error) => setError(err.message));
  }, [classId, sectionId]);

  const assignedCount = useMemo(() => rows.filter((row) => row.assigned).length, [rows]);

  function onClassChange(value: string) {
    setClassId(value);
    setSectionId("");
    setSubjectId("");
    setSubjectOpen(false);
    setSubjectQuery("");
    setSearched(false);
    setRows([]);
  }

  const selectedSubject = subjects.find((row) => row.id === subjectId);
  const subjectChoices = useMemo(() => {
    const needle = subjectQuery.trim().toLowerCase();
    if (!needle) return subjects;
    return subjects.filter((row) => row.name.toLowerCase().includes(needle));
  }, [subjects, subjectQuery]);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!classId || !sectionId || !subjectId) {
      setError("Class, section, and subject are required.");
      setSearched(false);
      return;
    }
    setBusy(true);
    try {
      setRows(await api<StudentRow[]>(`/subjects/${subjectId}/optional-students?sectionId=${sectionId}`));
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load students.");
      setSearched(false);
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string, assigned: boolean) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, assigned } : row)));
  }

  function toggleAll(assigned: boolean) {
    setRows((current) => current.map((row) => ({ ...row, assigned })));
  }

  async function onSave() {
    if (!subjectId || !searched) return;
    setBusy(true);
    setError("");
    try {
      setRows(
        await api<StudentRow[]>(`/subjects/${subjectId}/optional-students`, {
          method: "PUT",
          body: JSON.stringify({
            sectionId,
            studentIds: rows.filter((row) => row.assigned).map((row) => row.id),
          }),
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save optional subjects.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page os-page">
      <div className="aq-top">
        <h1>Optional Subject</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Optional Subject</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <form className="aq-card gc-card os-card" onSubmit={onSearch}>
        <h2>Select Criteria</h2>
        <div className="gc-grid">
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
              onChange={(event) => {
                setSectionId(event.target.value);
                setSubjectId("");
                setSubjectOpen(false);
                setSubjectQuery("");
                setSearched(false);
                setRows([]);
              }}
              required
            >
              <option value="">Select Section *</option>
              {sectionsForClass(classes, classId, sections).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Subject <i>*</i>
            </span>
            <div className="as-search">
              <button
                className={`${control} as-search-btn`}
                type="button"
                disabled={!classId || !sectionId}
                onClick={() => setSubjectOpen((open) => !open)}
              >
                <span>{selectedSubject?.name || "Select Subject *"}</span>
                <i className={`fa-solid fa-chevron-${subjectOpen ? "up" : "down"}`} />
              </button>
              {subjectOpen ? (
                <div className="as-search-panel os-subject-panel">
                  <input
                    value={subjectQuery}
                    onChange={(event) => setSubjectQuery(event.target.value)}
                    placeholder="Search subject..."
                    autoFocus
                  />
                  {subjectChoices.length ? (
                    subjectChoices.map((row) => (
                      <button
                        key={row.id}
                        className={subjectId === row.id ? "is-on" : undefined}
                        type="button"
                        onClick={() => {
                          setSubjectId(row.id);
                          setSubjectOpen(false);
                          setSubjectQuery("");
                        }}
                      >
                        {row.name}
                      </button>
                    ))
                  ) : (
                    <p className="os-subject-empty">
                      {subjects.length === 0
                        ? "No subjects for this class. Assign subjects first."
                        : "No subject matches that search."}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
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
            <h2>Student List</h2>
            <p className="os-count">
              {assignedCount} of {rows.length} assigned
            </p>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Admission No</th>
                  <th>Student Name</th>
                  <th>Father Name</th>
                  <th>Class</th>
                  <th>
                    <label className="os-check">
                      <input
                        type="checkbox"
                        checked={rows.length > 0 && rows.every((row) => row.assigned)}
                        onChange={(event) => toggleAll(event.target.checked)}
                      />
                      Assign
                    </label>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No Data Available in Table</td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={row.id}>
                      <td>{index + 1}</td>
                      <td>{row.registrationNo}</td>
                      <td>{row.name}</td>
                      <td>{row.fatherName || "—"}</td>
                      <td>{row.className}</td>
                      <td>
                        <input type="checkbox" checked={row.assigned} onChange={(event) => toggle(row.id, event.target.checked)} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
