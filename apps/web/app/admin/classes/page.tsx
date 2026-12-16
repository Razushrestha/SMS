"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";

type Section = { id: string; name: string; studentCount?: number };
type ClassRow = {
  id: string;
  name: string;
  studentCount: number;
  sections: Section[];
};

type SortKey = "name" | "students";
const PAGE_SIZE = 10;

export default function ClassesPage() {
  const [rows, setRows] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [name, setName] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [editing, setEditing] = useState<ClassRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [list, sectionRows] = await Promise.all([api<ClassRow[]>("/classes"), api<Section[]>("/sections")]);
    setRows(list.map((row) => ({ ...row, sections: row.sections ?? [] })));
    setSections(sectionRows);
    setSectionId((current) => current || sectionRows[0]?.id || "");
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle ? rows.filter((row) => row.name.toLowerCase().includes(needle)) : rows.slice();
    list.sort((left, right) => {
      const delta =
        sortKey === "students" ? left.studentCount - right.studentCount : left.name.localeCompare(right.name, undefined, { numeric: true });
      return delta * (sortDir === "asc" ? 1 : -1);
    });
    return list;
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
    setSectionId(sections[0]?.id ?? "");
  }

  async function onSave(event?: FormEvent) {
    event?.preventDefault();
    if (!isSchoolTitle(name)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    if (!sectionId) {
      setError("Section is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: name.trim(), sectionId });
      if (editing) await api(`/classes/${editing.id}`, { method: "PATCH", body });
      else await api("/classes", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the class.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: ClassRow) {
    setEditing(row);
    setName(row.name);
    setSectionId(row.sections[0]?.id ?? sections[0]?.id ?? "");
    setMenuId(null);
  }

  async function deleteItem(row: ClassRow) {
    setMenuId(null);
    if (!confirm(`Delete ${row.name}? Students in this class are removed permanently.`)) return;
    setError("");
    try {
      await api(`/classes/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the class.");
    }
  }

  function exportRows(kind: "copy" | "excel" | "csv") {
    const lines = [
      ["Class", "Section", "Students"],
      ...filtered.map((row) => [
        row.name,
        row.sections.map((item) => `${item.name} (${item.studentCount ?? 0})`).join(", ") || "—",
        String(row.studentCount),
      ]),
    ];
    if (kind === "copy") {
      void navigator.clipboard.writeText(lines.map((line) => line.join("\t")).join("\n"));
      return;
    }
    const csv = lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" }));
    link.download = `classes.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  function sectionLabel(row: ClassRow) {
    if (!row.sections.length) return "—";
    return row.sections.map((item) => `${item.name} (${item.studentCount ?? 0})`).join(", ");
  }

  return (
    <section className="vb-page sec-page">
      <div className="aq-top">
        <h1>Class</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Class</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit Class" : "Add Class"}</h2>
          <label>
            <span className="vb-label">
              Name <i>*</i>
            </span>
            <input
              className={control}
              value={name}
              onChange={(event) => {
                const next = event.target.value;
                setName(next);
                if (next.trim() && !isSchoolTitle(next)) setError(SCHOOL_TITLE_ERROR);
                else if (error === SCHOOL_TITLE_ERROR) setError("");
              }}
              required
            />
          </label>
          <fieldset className="cl-sections">
            <legend className="vb-label">
              Section <i>*</i>
            </legend>
            {sections.length === 0 ? (
              <p className="cl-section-empty">
                Add sections first. <Link href="/admin/academics/sections">Open Section</Link>
              </p>
            ) : (
              <div className="vb-radios">
                {sections.map((row) => (
                  <label key={row.id}>
                    <input
                      type="radio"
                      name="section"
                      checked={sectionId === row.id}
                      onChange={() => setSectionId(row.id)}
                      required
                    />
                    {row.name}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy || sections.length === 0}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Class" : "Save Class"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list">
          <div className="vb-list-head">
            <h2>Class List</h2>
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
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("name")}>
                      <i className={`fa-solid fa-sort-${sortKey === "name" && sortDir === "desc" ? "up" : "down"}`} /> Class
                    </button>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Section
                    </span>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("students")}>
                      <i className={`fa-solid fa-sort-${sortKey === "students" && sortDir === "desc" ? "up" : "down"}`} /> Students
                    </button>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Action
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>{sectionLabel(row)}</td>
                      <td>{row.studentCount}</td>
                      <td>
                        <div className="sec-pick">
                          <button
                            className="cl-select"
                            type="button"
                            onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}
                          >
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button type="button" onClick={() => editItem(row)}>
                                Edit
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
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {Array.from({ length: pages }, (_, index) => index + 1)
                .slice(0, 5)
                .map((n) =>
                  n === page ? (
                    <strong key={n}>{n}</strong>
                  ) : (
                    <button key={n} type="button" onClick={() => setPage(n)}>
                      {n}
                    </button>
                  ),
                )}
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
          <button className="os-fab" type="button" onClick={() => void onSave()} disabled={busy} title="Save">
            <i className="fa-solid fa-floppy-disk" />
          </button>
        </div>
      </div>
    </section>
  );
}
