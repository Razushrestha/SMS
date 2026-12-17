"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";

type Option = SectionOption;
type Assigned = { id: string; catalogId: string; name: string; kind: string; code: string };

export default function AssignSubjectPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<Option[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [rows, setRows] = useState<Assigned[]>([]);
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
    setRows([]);
  }

  const createHref =
    classId && sectionId
      ? `/admin/subjects/assign/create?classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}`
      : "/admin/subjects/assign/create";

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
      setRows(await api<Assigned[]>(`/assigned-subjects?classId=${classId}&sectionId=${sectionId}`));
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load assigned subjects.");
      setSearched(false);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/assigned-subjects/${id}`, { method: "DELETE" });
      setRows((current) => current.filter((row) => row.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the subject.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page os-page asg-page">
      <div className="aq-top">
        <h1>Assign Subject</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Assign Subject</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <form className="aq-card gc-card os-card asg-card" onSubmit={onSearch}>
        <div className="asg-head">
          <h2>Select Criteria</h2>
          <Link className="asg-add" href={createHref}>
            <i className="fa-solid fa-plus" /> Assign Subject
          </Link>
        </div>
        <div className="gc-grid asg-grid">
          <label>
            <span className="vb-label sr-only">Class</span>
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
            <span className="vb-label sr-only">Section</span>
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
        <Link className="os-fab" href={createHref} title="Assign subject">
          <i className="fa-solid fa-floppy-disk" />
        </Link>
      </form>

      {searched ? (
        <div className="vb-list aq-card gc-results">
          <div className="gc-print-bar">
            <h2>Assigned Subjects</h2>
            <p className="os-count">{rows.length} subject{rows.length === 1 ? "" : "s"}</p>
          </div>
          {rows.length === 0 ? (
            <div className="esk-empty">
              <div>
                <i className="fa-light fa-book-open" />
              </div>
              <h5>No Subjects Found</h5>
              <p>Use Assign Subject to attach catalog subjects to this class and section.</p>
            </div>
          ) : (
            <table className="esk-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Subject</th>
                  <th>Type</th>
                  <th>Code</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.id}>
                    <td>{index + 1}</td>
                    <td>{row.name}</td>
                    <td>{row.kind === "practical" ? "Practical" : "Theory"}</td>
                    <td>{row.code}</td>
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
