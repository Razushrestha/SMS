"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { materialCsv } from "@/lib/study-materials";

type Row = { id: string; name: string; status: string };
type SortKey = "name" | "status";

const PAGE_SIZE = 10;

export default function CourseLevelPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    setRows(await api<Row[]>("/learning/course-levels"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return rows
      .filter((row) => !needle || row.name.toLowerCase().includes(needle))
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (sortKey === "status") return a.status.localeCompare(b.status) * dir;
        return a.name.localeCompare(b.name) * dir;
      });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function resetForm() {
    setEditing(null);
    setName("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const title = name.trim();
    if (!title) {
      setError("Level title is required.");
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
      if (editing) await api(`/learning/course-levels/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/course-levels", { method: "POST", body });
      await load();
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the level.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(row: Row) {
    setError("");
    try {
      await api(`/learning/course-levels/${row.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: row.status === "active" ? "inactive" : "active" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the level.");
    }
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/learning/course-levels/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the level.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["Name", "Status"], ...filtered.map((row) => [row.name, row.status === "active" ? "Active" : "Inactive"])],
      format,
      "course-levels",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page ct-page clv-page">
      <div className="aq-top print:hidden">
        <h1>Course Level</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Course Level</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card clv-form">
            <h2>{editing ? "Edit Course Level" : "Add Course Level"}</h2>
            <label>
              <span className="vb-label">
                Level Title <i>*</i>
              </span>
              <input className={control} value={name} onChange={(event) => setName(event.target.value)} placeholder="Level Title *" required />
            </label>
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Save Level" : "Add Course Level"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list ct-list">
          <div className="sm-list-head print:hidden">
            <h2>Course Level</h2>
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
                    <button className="sec-sort" type="button" onClick={() => {
                      if (sortKey === "name") setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
                      else {
                        setSortKey("name");
                        setSortDir("asc");
                      }
                    }}>
                      <i className={`fa-solid fa-sort-${sortKey === "name" && sortDir === "asc" ? "up" : "down"}`} /> Name
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => {
                      if (sortKey === "status") setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
                      else {
                        setSortKey("status");
                        setSortDir("asc");
                      }
                    }}>
                      <i className={`fa-solid fa-sort-${sortKey === "status" && sortDir === "asc" ? "up" : "down"}`} /> Status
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
                    <td colSpan={3}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>
                        <button
                          className={`clist-switch${row.status === "active" ? " is-on" : ""}`}
                          type="button"
                          aria-pressed={row.status === "active"}
                          onClick={() => void toggleStatus(row)}
                        />
                      </td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(row);
                                  setName(row.name);
                                  setMenuId(null);
                                  setError("");
                                }}
                              >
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
        </div>
      </div>
    </section>
  );
}
