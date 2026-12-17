"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { materialCsv } from "@/lib/study-materials";

type Row = { id: string; name: string };
type SortKey = "sl" | "name";

const PAGE_SIZE = 10;

export default function StudentCategoriesPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("sl");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    setRows(await api<Row[]>("/student-categories"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = (needle ? rows.filter((row) => row.name.toLowerCase().includes(needle)) : rows.slice()).map((row, index) => ({
      ...row,
      sl: index + 1,
    }));
    return list.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "name") return a.name.localeCompare(b.name) * dir;
      return (a.sl - b.sl) * dir;
    });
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
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const title = name.trim();
    if (!title) {
      setError("Type is required.");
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
      if (editing) await api(`/student-categories/${editing.id}`, { method: "PATCH", body });
      else await api("/student-categories", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the category.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Row) {
    setEditing(row);
    setName(row.name);
    setMenuId(null);
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/student-categories/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the category.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["SL", "Category"], ...filtered.map((row) => [String(row.sl), row.name])],
      format,
      "student-categories",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page ct-page scat-page">
      <div className="aq-top print:hidden">
        <h1>Student Category</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Student</span>
          <span>|</span>
          <strong>Student Category</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card scat-form">
            <h2>{editing ? "Edit Student Category" : "Add Student Category"}</h2>
            <label>
              <span className="vb-label">
                Type <i>*</i>
              </span>
              <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Category" : "Save Category"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list ct-list">
          <div className="sm-list-head print:hidden">
            <h2>Student Category List</h2>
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
                    <button className="sec-sort" type="button" onClick={() => toggleSort("sl")}>
                      <i className={`fa-solid fa-sort-${sortKey === "sl" && sortDir === "asc" ? "up" : "down"}`} /> SL
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("name")}>
                      <i className={`fa-solid fa-sort-${sortKey === "name" && sortDir === "asc" ? "up" : "down"}`} /> Category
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
                      <td>{row.sl}</td>
                      <td>{row.name}</td>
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
