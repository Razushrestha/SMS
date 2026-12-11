"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Student = { id: string; registrationNo: string; name: string; classId: string; className: string };
type Classroom = { id: string; name: string };
type Settings = { pageSize: number };

export default function PromotePage() {
  const [rows, setRows] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [settings, setSettings] = useState<Settings>({ pageSize: 25 });
  const [nameQuery, setNameQuery] = useState("");
  const [tableQuery, setTableQuery] = useState("");
  const [classId, setClassId] = useState("");
  const [targetClassId, setTargetClassId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const [data, rooms] = await Promise.all([
      api<{ settings: Settings; rows: Student[] }>("/students/promote"),
      api<Classroom[]>("/classes"),
    ]);
    setSettings({ pageSize: data.settings.pageSize || 25 });
    setRows(data.rows);
    setClasses(rooms);
    setSelected((current) => current.filter((id) => data.rows.some((row) => row.id === id)));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const name = nameQuery.trim().toLowerCase();
    const table = tableQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (classId && row.classId !== classId) return false;
      if (name && !row.name.toLowerCase().includes(name) && !row.registrationNo.toLowerCase().includes(name)) return false;
      if (table) {
        const hay = `${row.registrationNo} ${row.name} ${row.className}`.toLowerCase();
        if (!hay.includes(table)) return false;
      }
      return true;
    });
  }, [rows, nameQuery, tableQuery, classId]);

  const pageSize = settings.pageSize;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pageIds = pageRows.map((row) => row.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function resetFilters() {
    setNameQuery("");
    setTableQuery("");
    setClassId("");
    setPage(1);
  }

  function toggleRow(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function togglePage(checked: boolean) {
    setSelected((current) => {
      if (checked) return [...new Set([...current, ...pageIds])];
      return current.filter((id) => !pageIds.includes(id));
    });
  }

  async function persistPageSize(next: number) {
    const pageSizeNext = [10, 25, 50, 100].includes(next) ? next : 25;
    setSettings({ pageSize: pageSizeNext });
    setPage(1);
    await api("/students/promote/settings", { method: "PATCH", body: JSON.stringify({ pageSize: pageSizeNext }) }).catch(() => undefined);
  }

  async function promote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNote("");
    if (!selected.length) {
      setError("Select students to promote.");
      return;
    }
    if (!targetClassId) {
      setError("Choose a target class.");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ updated: number; skipped: number; targetClass: string }>("/students/promote", {
        method: "POST",
        body: JSON.stringify({ studentIds: selected, classId: targetClassId }),
      });
      await load();
      setSelected([]);
      if (!result.updated) {
        setNote("Those students are already in the target class.");
      } else {
        setNote(
          `Promoted ${result.updated} student${result.updated === 1 ? "" : "s"} to ${result.targetClass}${
            result.skipped ? `. ${result.skipped} already in that class.` : "."
          }`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not promote the students");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageChrome
      icon="fa-light fa-graduation-cap"
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Promote Students" }]}
      actions={
        <button className="esk-btn-ghost" type="button" onClick={() => void load().catch((err: Error) => setError(err.message))}>
          <i className="fa-light fa-rotate-right" /> Reload
        </button>
      }
    >
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}

      <div className="pr-stat">
        <span className="pr-stat-icon"><i className="fa-light fa-users" /></span>
        <div>
          <strong>{filtered.length}</strong>
          <span>Displayed Students</span>
        </div>
      </div>

      <div className="pr-filters">
        <label>
          Search student
          <span className="pr-search">
            <i className="fa-light fa-magnifying-glass" />
            <input
              value={nameQuery}
              placeholder="Type name or reg number..."
              onChange={(event) => { setNameQuery(event.target.value); setPage(1); }}
            />
          </span>
        </label>
        <label>
          Filter by class
          <select value={classId} onChange={(event) => { setClassId(event.target.value); setPage(1); }}>
            <option value="">-- Select a class --</option>
            {classes.map((room) => (
              <option key={room.id} value={room.id}>{room.name}</option>
            ))}
          </select>
        </label>
        <button className="pr-reset" type="button" onClick={resetFilters}>
          <i className="fa-light fa-rotate-right" /> Reset
        </button>
      </div>

      <div className="pr-layout">
        <section className="pr-card">
          <h1>
            <span>1</span>
            All Active Students
          </h1>
          <div className="pr-toolbar">
            <label>
              Show
              <select value={pageSize} onChange={(event) => void persistPageSize(Number(event.target.value))}>
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
              entries
            </label>
            <input
              value={tableQuery}
              placeholder="Search displayed students"
              onChange={(event) => { setTableQuery(event.target.value); setPage(1); }}
            />
          </div>
          <div className="pr-table-wrap">
            <table className="pr-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={(event) => togglePage(event.target.checked)}
                      aria-label="Select displayed students"
                    />
                  </th>
                  <th>Reg #</th>
                  <th>Student Name</th>
                  <th>Current Class</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="pr-empty">No active students match this filter.</td>
                  </tr>
                ) : (
                  pageRows.map((row) => (
                    <tr key={row.id} className={selected.includes(row.id) ? "on" : undefined}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.includes(row.id)}
                          onChange={() => toggleRow(row.id)}
                          aria-label={`Select ${row.name}`}
                        />
                      </td>
                      <td className="sl-reg">{row.registrationNo}</td>
                      <td>{row.name}</td>
                      <td>{row.className}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="sl-pager">
            <p>
              Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1} to {Math.min(page * pageSize, filtered.length)} of {filtered.length} entries
            </p>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
              <strong>{page}</strong>
              <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          </div>
        </section>

        <form className="pr-side" onSubmit={promote}>
          <h2><i className="fa-light fa-layer-group" /> Promote To</h2>
          <div className="pr-selected">
            <strong>{selected.length}</strong>
            <span>Students Selected</span>
          </div>
          <label>
            Target class *
            <select value={targetClassId} onChange={(event) => setTargetClassId(event.target.value)} required>
              <option value="">-- Select target class --</option>
              {classes.map((room) => (
                <option key={room.id} value={room.id}>{room.name}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={saving || !selected.length || !targetClassId}>
            <i className="fa-solid fa-check" /> Promote Selected
          </button>
          <p>This will update the class for selected students across all records.</p>
        </form>
      </div>
    </PageChrome>
  );
}
