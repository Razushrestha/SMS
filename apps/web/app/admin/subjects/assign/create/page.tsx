"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";

type Option = SectionOption;
type Catalog = { id: string; name: string; kind: string; code: string };
type Assigned = { catalogId: string };

function AssignSubjectCreateInner() {
  const params = useSearchParams();
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<Option[]>([]);
  const [catalog, setCatalog] = useState<Catalog[]>([]);
  const [classId, setClassId] = useState(params.get("classId") ?? "");
  const [sectionId, setSectionId] = useState(params.get("sectionId") ?? "");
  const [selected, setSelected] = useState<string[]>([]);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<Option[]>("/classes"), api<Option[]>("/sections"), api<Catalog[]>("/subject-catalog")])
      .then(([classRows, sectionRows, subjects]) => {
        setClasses(classRows);
        setSections(sectionRows);
        setCatalog(subjects);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const assignedCount = useMemo(() => selected.length, [selected]);

  function onClassChange(value: string) {
    setClassId(value);
    setSectionId("");
    setSearched(false);
    setSelected([]);
  }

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
      const assigned = await api<Assigned[]>(`/assigned-subjects?classId=${classId}&sectionId=${sectionId}`);
      setSelected(assigned.map((row) => row.catalogId));
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load subjects.");
      setSearched(false);
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string, on: boolean) {
    setSelected((current) => (on ? [...new Set([...current, id])] : current.filter((item) => item !== id)));
  }

  function toggleAll(on: boolean) {
    setSelected(on ? catalog.map((item) => item.id) : []);
  }

  async function onSave() {
    if (!searched) return;
    setBusy(true);
    setError("");
    try {
      await api("/assigned-subjects", {
        method: "PUT",
        body: JSON.stringify({ classId, sectionId, catalogIds: selected }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign subjects.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page os-page asg-page">
      <div className="aq-top">
        <h1>Assign Subject create</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <Link href="/admin/subjects/assign">Assign Subject</Link>
          <span>|</span>
          <strong>Assign Subject create</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <form className="aq-card gc-card os-card asg-card" onSubmit={onSearch}>
        <h2>Select Criteria</h2>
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
        <button className="os-fab" type="button" onClick={() => void onSave()} disabled={!searched || busy} title="Save">
          <i className="fa-solid fa-floppy-disk" />
        </button>
      </form>

      {searched ? (
        <div className="vb-list aq-card gc-results">
          <div className="gc-print-bar">
            <h2>Subject List</h2>
            <p className="os-count">
              {assignedCount} of {catalog.length} assigned
            </p>
          </div>
          {catalog.length === 0 ? (
            <div className="esk-empty">
              <div>
                <i className="fa-light fa-book" />
              </div>
              <h5>No Subjects Found</h5>
              <p>Add subjects in the Subjects catalog first.</p>
            </div>
          ) : (
            <table className="esk-table">
              <thead>
                <tr>
                  <th>
                    <label className="os-check">
                      <input
                        type="checkbox"
                        checked={catalog.length > 0 && selected.length === catalog.length}
                        onChange={(event) => toggleAll(event.target.checked)}
                      />
                      SL
                    </label>
                  </th>
                  <th>Subject</th>
                  <th>Type</th>
                  <th>Code</th>
                </tr>
              </thead>
              <tbody>
                {catalog.map((row, index) => (
                  <tr key={row.id}>
                    <td>
                      <label className="os-check">
                        <input
                          type="checkbox"
                          checked={selected.includes(row.id)}
                          onChange={(event) => toggle(row.id, event.target.checked)}
                        />
                        {index + 1}
                      </label>
                    </td>
                    <td>{row.name}</td>
                    <td>{row.kind === "practical" ? "Practical" : "Theory"}</td>
                    <td>{row.code}</td>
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

export default function AssignSubjectCreatePage() {
  return (
    <Suspense>
      <AssignSubjectCreateInner />
    </Suspense>
  );
}
