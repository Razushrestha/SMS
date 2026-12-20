"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { SearchSelect } from "@/components/search-select";
import { api } from "@/lib/api";
import {
  LIBRARY_ISSUE_PAGE_SIZE,
  emptyAllIssuedCriteria,
  exportAllIssuedBooks,
  filterAllIssuedBooks,
  libraryBookOptionLabel,
  libraryIssueStatus,
  searchAllIssuedBooks,
  sortAllIssuedBooks,
  type AllIssuedCriteria,
  type AllIssuedSort,
  type LibraryIssueBook,
  type LibraryIssueRow,
} from "@/lib/library-issues";
import type { LibraryBookOption } from "@/lib/library-books";

export default function AllIssuedBooksPage() {
  const [rows, setRows] = useState<LibraryIssueRow[]>([]);
  const [books, setBooks] = useState<LibraryIssueBook[]>([]);
  const [subjects, setSubjects] = useState<LibraryBookOption[]>([]);
  const [draft, setDraft] = useState<AllIssuedCriteria>(emptyAllIssuedCriteria);
  const [applied, setApplied] = useState<AllIssuedCriteria>(emptyAllIssuedCriteria);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<AllIssuedSort>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<LibraryIssueRow[]>("/library/issues"),
      api<LibraryIssueBook[]>("/library/books"),
      api<LibraryBookOption[]>("/subject-catalog"),
    ])
      .then(([issues, bookRows, subjectRows]) => {
        setRows(issues);
        setBooks(bookRows);
        setSubjects(subjectRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(
    () => sortAllIssuedBooks(searchAllIssuedBooks(filterAllIssuedBooks(rows, applied), quick), sortKey, sortDir),
    [rows, applied, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / LIBRARY_ISSUE_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LIBRARY_ISSUE_PAGE_SIZE, page * LIBRARY_ISSUE_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: AllIssuedSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: AllIssuedSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function onSearch(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setApplied({ ...draft, bookNo: draft.bookNo.trim() });
    setPage(1);
    setBusy(false);
  }

  return (
    <section className="vb-page sec-page lb-page bc-page li-page ail-page">
      <div className="aq-top">
        <h1>Issued Book List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Library</span>
          <span>|</span>
          <strong>Issued Book List</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <form className="sa-card hw-criteria ail-criteria print:hidden" onSubmit={onSearch}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="ail-filters">
          <label className="sa-field">
            <span>Book</span>
            <SearchSelect
              value={draft.bookId}
              onChange={(bookId) => setDraft((current) => ({ ...current, bookId }))}
              options={books.map((row) => ({ value: row.id, label: libraryBookOptionLabel(row) }))}
              placeholder="Select Book Name"
              heading="Select Book"
            />
          </label>
          <label className="sa-field">
            <span>Search By Book ID</span>
            <input
              value={draft.bookNo}
              onChange={(event) => setDraft((current) => ({ ...current, bookNo: event.target.value }))}
              placeholder=""
            />
          </label>
          <label className="sa-field">
            <span>Subject</span>
            <SearchSelect
              value={draft.subjectId}
              onChange={(subjectId) => setDraft((current) => ({ ...current, subjectId }))}
              options={subjects.map((row) => ({ value: row.id, label: row.name }))}
              placeholder="Select Subjects"
              heading="Select Subject"
            />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
          </button>
        </div>
      </form>
      <div className="vb-list aq-card sec-list sm-list bc-list ail-list">
        <div className="sm-list-head print:hidden">
          <h2>All Issued Book</h2>
          <label className="aq-quick">
            <i className="fa-solid fa-magnifying-glass" />
            <input
              value={quick}
              onChange={(event) => {
                setQuick(event.target.value);
                setPage(1);
              }}
              placeholder="QUICK SEARCH"
            />
          </label>
          <div className="vb-exports">
            <button type="button" title="Copy" onClick={() => exportAllIssuedBooks(filtered, "copy")}>
              <i className="fa-light fa-copy" />
            </button>
            <button type="button" title="Excel" onClick={() => exportAllIssuedBooks(filtered, "excel")}>
              <i className="fa-light fa-file-excel" />
            </button>
            <button type="button" title="CSV" onClick={() => exportAllIssuedBooks(filtered, "csv")}>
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
                <th>{sortHead("title", "Book Title")}</th>
                <th>{sortHead("bookNo", "Book No")}</th>
                <th>{sortHead("isbn", "ISBN No")}</th>
                <th>{sortHead("memberName", "Member Name")}</th>
                <th>{sortHead("author", "Author")}</th>
                <th>{sortHead("subject", "Subject")}</th>
                <th>{sortHead("issuedOn", "Issue Date")}</th>
                <th>{sortHead("dueOn", "Return Date")}</th>
                <th>
                  <span className="sec-sort">Status</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9}>No Data Available In Table</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.bookTitle}</td>
                    <td>{row.bookNo || ""}</td>
                    <td>{row.isbn || ""}</td>
                    <td>{row.memberName}</td>
                    <td>{row.author || ""}</td>
                    <td>{row.subjectName || ""}</td>
                    <td>{row.issuedOn}</td>
                    <td>{row.dueOn || ""}</td>
                    <td>{libraryIssueStatus(row)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="aq-pager">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * LIBRARY_ISSUE_PAGE_SIZE + 1} to{" "}
            {Math.min(page * LIBRARY_ISSUE_PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
    </section>
  );
}
