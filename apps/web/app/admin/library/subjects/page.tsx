"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { SearchSelect } from "@/components/search-select";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import type { LibraryCategoryRow } from "@/lib/library-books";
import {
  LIBRARY_SUBJECT_PAGE_SIZE,
  exportLibrarySubjects,
  searchLibrarySubjects,
  sortLibrarySubjects,
  type LibrarySubjectRow,
  type LibrarySubjectSort,
} from "@/lib/library-subjects";

const emptyForm = { name: "", categoryId: "", code: "" };

export default function LibrarySubjectsPage() {
  const [rows, setRows] = useState<LibrarySubjectRow[]>([]);
  const [categories, setCategories] = useState<LibraryCategoryRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<LibrarySubjectRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<LibrarySubjectSort>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [subjects, cats] = await Promise.all([
      api<LibrarySubjectRow[]>("/subject-catalog"),
      api<LibraryCategoryRow[]>("/library/categories"),
    ]);
    setRows(subjects);
    setCategories(cats);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(
    () => sortLibrarySubjects(searchLibrarySubjects(rows, quick), sortKey, sortDir),
    [rows, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / LIBRARY_SUBJECT_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LIBRARY_SUBJECT_PAGE_SIZE, page * LIBRARY_SUBJECT_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: LibrarySubjectSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: LibrarySubjectSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setForm(emptyForm);
  }

  function pick<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Subject name is required.");
      return;
    }
    if (!form.categoryId) {
      setError("Category is required.");
      return;
    }
    if (!form.code.trim()) {
      setError("Subject code is required.");
      return;
    }
    if (!isSchoolTitle(form.name) || !isSchoolTitle(form.code)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        code: form.code.trim(),
        categoryId: form.categoryId,
        kind: editing?.kind ?? "theory",
        optional: Boolean(editing?.optional),
      });
      if (editing) await api(`/subject-catalog/${editing.id}`, { method: "PATCH", body });
      else await api("/subject-catalog", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the subject.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: LibrarySubjectRow) {
    setEditing(row);
    setForm({ name: row.name, categoryId: row.libraryCategoryId ?? "", code: row.code });
    setMenuId(null);
  }

  async function remove(row: LibrarySubjectRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/subject-catalog/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the subject.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page bc-page ls-page">
      <div className="aq-top">
        <h1>Subject</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Library</span>
          <span>|</span>
          <strong>Subject</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Subject" : "Add Subject"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Subject Name <i>*</i>
            </span>
            <input value={form.name} onChange={(event) => pick("name", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Category <i>*</i>
            </span>
            <SearchSelect
              value={form.categoryId}
              onChange={(value) => pick("categoryId", value)}
              options={categories.map((row) => ({ value: row.id, label: row.name }))}
              placeholder="Category Name"
              heading="Select Category"
            />
          </label>
          <label className="sa-field">
            <span>
              Subject Code <i>*</i>
            </span>
            <input value={form.code} onChange={(event) => pick("code", event.target.value)} required />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Subject" : "Save Subject"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Subject List</h2>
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
              <button type="button" title="Copy" onClick={() => exportLibrarySubjects(filtered, "copy")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportLibrarySubjects(filtered, "excel")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportLibrarySubjects(filtered, "csv")}>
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
                  <th>{sortHead("sl", "SL")}</th>
                  <th>{sortHead("name", "Subject")}</th>
                  <th>{sortHead("category", "Category Name")}</th>
                  <th>{sortHead("code", "Subject Code")}</th>
                  <th>
                    <span className="sec-sort">
                      Action <i className="fa-solid fa-sort" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * LIBRARY_SUBJECT_PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.categoryName || ""}</td>
                      <td>{row.code}</td>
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
                              <button type="button" onClick={() => void remove(row)}>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * LIBRARY_SUBJECT_PAGE_SIZE + 1} to{" "}
              {Math.min(page * LIBRARY_SUBJECT_PAGE_SIZE, filtered.length)} of {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
                <button className={n === page ? "is-on" : undefined} key={n} type="button" onClick={() => setPage(n)}>
                  {n}
                </button>
              ))}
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
