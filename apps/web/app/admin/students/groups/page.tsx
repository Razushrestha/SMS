"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { materialCsv } from "@/lib/study-materials";

type Member = { id: string; studentId: string; studentName: string };
type Group = { id: string; name: string; members: Member[] };
type Student = { id: string; name: string; registrationNo?: string; status?: string };
type SortKey = "name" | "students";

const PAGE_SIZE = 10;

export default function StudentGroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Group | null>(null);
  const [assigning, setAssigning] = useState<Group | null>(null);
  const [studentId, setStudentId] = useState("");
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    const [groupRows, people] = await Promise.all([api<Group[]>("/student-groups"), api<Student[]>("/students")]);
    setGroups(groupRows);
    setStudents(people);
    setAssigning((current) => (current ? groupRows.find((row) => row.id === current.id) ?? null : null));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle ? groups.filter((row) => row.name.toLowerCase().includes(needle)) : groups.slice();
    return list.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "students") return ((a.members?.length ?? 0) - (b.members?.length ?? 0)) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
  }, [groups, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const liveAssign = assigning ? groups.find((row) => row.id === assigning.id) ?? assigning : null;
  const available = students.filter(
    (person) => person.status !== "inactive" && !(liveAssign?.members ?? []).some((row) => row.studentId === person.id),
  );

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function resetForm() {
    setEditing(null);
    setName("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const title = name.trim();
    if (!title) {
      setError("Group is required.");
      return;
    }
    if (!isSchoolTitle(title)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: title });
      if (editing) await api(`/student-groups/${editing.id}`, { method: "PATCH", body });
      else await api("/student-groups", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the group.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Group) {
    setEditing(row);
    setName(row.name);
    setAssigning(null);
    setMenuId(null);
  }

  function assignItem(row: Group) {
    setAssigning(row);
    setStudentId("");
    setMenuId(null);
  }

  async function deleteItem(row: Group) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/student-groups/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      if (assigning?.id === row.id) setAssigning(null);
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the group.");
    }
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    if (!liveAssign) return;
    setError("");
    try {
      await api("/student-groups/members", { method: "POST", body: JSON.stringify({ groupId: liveAssign.id, studentId }) });
      setStudentId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the student.");
    }
  }

  async function removeMember(id: string) {
    setError("");
    try {
      await api(`/student-groups/members/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the student.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["Group", "Students"], ...filtered.map((row) => [row.name, String(row.members?.length ?? 0)])],
      format,
      "student-groups",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page ct-page scat-page sg-page">
      <div className="aq-top print:hidden">
        <h1>Student Group</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Student Group</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card scat-form">
            <h2>{editing ? "Edit Student Group" : "Add Student Group"}</h2>
            <label>
              <span className="vb-label">
                Group <i>*</i>
              </span>
              <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Group" : "Save Group"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list ct-list">
          {liveAssign ? (
            <>
              <div className="sm-list-head print:hidden">
                <h2>
                  Assign Students <span>| Group : {liveAssign.name}</span>
                </h2>
                <button className="cl-select" type="button" onClick={() => setAssigning(null)}>
                  Back to list
                </button>
              </div>
              <form className="sg-assign print:hidden" onSubmit={(event) => void addMember(event)}>
                <label className="sa-field">
                  <span>Student *</span>
                  <select value={studentId} onChange={(event) => setStudentId(event.target.value)} required>
                    <option value="">Select Student *</option>
                    {available.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.registrationNo ? `${row.registrationNo} · ${row.name}` : row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="sa-save" type="submit">
                  Add Student
                </button>
              </form>
              <div className="esk-table-scroll">
                <table className="esk-table aq-table vb-table">
                  <thead>
                    <tr>
                      <th>SL</th>
                      <th>Student</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(liveAssign.members ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={3}>&nbsp;</td>
                      </tr>
                    ) : (
                      liveAssign.members.map((row, index) => (
                        <tr key={row.id}>
                          <td>{index + 1}</td>
                          <td>{row.studentName}</td>
                          <td>
                            <button className="esk-btn-ghost" type="button" onClick={() => void removeMember(row.id)}>
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                {(liveAssign.members ?? []).length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
              </div>
            </>
          ) : (
            <>
              <div className="sm-list-head print:hidden">
                <h2>Student Group List</h2>
                <label className="aq-quick">
                  <i className="fa-solid fa-magnifying-glass" />
                  <input
                    value={quick}
                    onChange={(event) => {
                      setQuick(event.target.value);
                      setPage(1);
                    }}
                    placeholder="SEARCH"
                  />
                </label>
                <div className="vb-exports">
                  <button type="button" title="Copy" onClick={() => exportRows("copy")}>
                    <i className="fa-light fa-copy" />
                  </button>
                  <button type="button" title="Excel" onClick={() => exportRows("excel")}>
                    <i className="fa-light fa-file-excel" />
                  </button>
                  <button type="button" title="CSV" onClick={() => exportRows("csv")}>
                    <i className="fa-light fa-file-csv" />
                  </button>
                  <button type="button" title="PDF" onClick={() => window.print()}>
                    <i className="fa-light fa-file-pdf" />
                  </button>
                  <button type="button" title="Print" onClick={() => window.print()}>
                    <i className="fa-light fa-print" />
                  </button>
                </div>
              </div>
              <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
                <i className="fa-solid fa-house" />
              </Link>
              <div className="esk-table-scroll">
                <table className="esk-table aq-table vb-table">
                  <thead>
                    <tr>
                      <th>
                        <button className="sec-sort" type="button" onClick={() => toggleSort("name")}>
                          <i className={`fa-solid fa-sort-${sortKey === "name" && sortDir === "asc" ? "up" : "down"}`} /> Group
                        </button>
                      </th>
                      <th>
                        <button className="sec-sort" type="button" onClick={() => toggleSort("students")}>
                          <i className={`fa-solid fa-sort-${sortKey === "students" && sortDir === "asc" ? "up" : "down"}`} /> Students
                        </button>
                      </th>
                      <th>
                        <span className="sec-sort">
                          <i className="fa-solid fa-sort-down" /> Actions
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.length === 0 ? (
                      <tr>
                        <td colSpan={3}>&nbsp;</td>
                      </tr>
                    ) : (
                      visible.map((row) => (
                        <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                          <td>{row.name}</td>
                          <td>{row.members?.length ?? 0}</td>
                          <td>
                            <div className="sec-pick">
                              <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                                Select <i className="fa-solid fa-chevron-down" />
                              </button>
                              {menuId === row.id ? (
                                <div className="sec-menu">
                                  <button type="button" onClick={() => editItem(row)}>
                                    Edit
                                  </button>
                                  <button type="button" onClick={() => assignItem(row)}>
                                    Assign Students
                                  </button>
                                  <button type="button" onClick={() => void deleteItem(row)}>
                                    Delete
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
              </div>
              <div className="aq-pager print:hidden">
                <span>
                  Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
                  entries
                </span>
                <div>
                  <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                    ‹
                  </button>
                  {filtered.length === 0 ? null : <strong>{Math.min(page, pages)}</strong>}
                  <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                    ›
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
