"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { SearchSelect } from "@/components/search-select";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import {
  LIBRARY_ISSUE_PAGE_SIZE,
  exportIssueMembers,
  exportIssuedBooks,
  issuableLibraryBooks,
  libraryBookOptionLabel,
  libraryIssueStatus,
  searchIssuedBooks,
  sortIssuedBooks,
  type LibraryIssueBook,
  type LibraryIssueRow,
  type LibraryIssueSort,
} from "@/lib/library-issues";
import {
  LIBRARY_MEMBER_PAGE_SIZE,
  searchLibraryMembers,
  sortLibraryMembers,
  type LibraryMemberRow,
  type LibraryMemberSort,
} from "@/lib/library-members";

export default function IssueReturnPage() {
  const search = useSearchParams();
  const memberId = search.get("memberId") || "";
  const [members, setMembers] = useState<LibraryMemberRow[]>([]);
  const [books, setBooks] = useState<LibraryIssueBook[]>([]);
  const [issues, setIssues] = useState<LibraryIssueRow[]>([]);
  const [bookId, setBookId] = useState("");
  const [returnDate, setReturnDate] = useState(today());
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<LibraryMemberSort | LibraryIssueSort>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  const member = members.find((row) => row.id === memberId) ?? null;

  async function loadMembers() {
    setMembers(await api<LibraryMemberRow[]>("/library/members"));
  }

  async function loadBooks() {
    setBooks(await api<LibraryIssueBook[]>("/library/books"));
  }

  async function loadIssues(id: string) {
    setIssues(await api<LibraryIssueRow[]>(`/library/issues?memberId=${id}`));
  }

  useEffect(() => {
    Promise.all([loadMembers(), loadBooks()])
      .catch((err: Error) => setError(err.message))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    setQuick("");
    setPage(1);
    setBookId("");
    setReturnDate(today());
    setSortKey(memberId ? "title" : "name");
    setSortDir("asc");
    if (!memberId) {
      setIssues([]);
      return;
    }
    loadIssues(memberId).catch((err: Error) => setError(err.message));
  }, [memberId]);

  const filteredMembers = useMemo(
    () => sortLibraryMembers(searchLibraryMembers(members, quick), sortKey as LibraryMemberSort, sortDir),
    [members, quick, sortKey, sortDir],
  );
  const bookOptions = useMemo(() => issuableLibraryBooks(books, bookId), [books, bookId]);
  const memberPages = Math.max(1, Math.ceil(filteredMembers.length / LIBRARY_MEMBER_PAGE_SIZE));
  const visibleMembers = filteredMembers.slice((page - 1) * LIBRARY_MEMBER_PAGE_SIZE, page * LIBRARY_MEMBER_PAGE_SIZE);

  const filteredIssues = useMemo(
    () => sortIssuedBooks(searchIssuedBooks(issues, quick), sortKey as LibraryIssueSort, sortDir),
    [issues, quick, sortKey, sortDir],
  );
  const issuePages = Math.max(1, Math.ceil(filteredIssues.length / LIBRARY_ISSUE_PAGE_SIZE));
  const visibleIssues = filteredIssues.slice((page - 1) * LIBRARY_ISSUE_PAGE_SIZE, page * LIBRARY_ISSUE_PAGE_SIZE);
  const pages = memberId ? issuePages : memberPages;
  const filteredCount = memberId ? filteredIssues.length : filteredMembers.length;
  const pageSize = memberId ? LIBRARY_ISSUE_PAGE_SIZE : LIBRARY_MEMBER_PAGE_SIZE;

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: LibraryMemberSort | LibraryIssueSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: LibraryMemberSort | LibraryIssueSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  async function onIssue(event: FormEvent) {
    event.preventDefault();
    if (!memberId) return;
    if (!bookId) {
      setError("Book is required.");
      return;
    }
    if (!returnDate) {
      setError("Return date is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/library/issues", {
        method: "POST",
        body: JSON.stringify({ bookId, memberId, issuedOn: today(), dueOn: returnDate }),
      });
      setBookId("");
      await Promise.all([loadIssues(memberId), loadBooks()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not issue the book.");
    } finally {
      setBusy(false);
    }
  }

  async function returnBook(id: string) {
    setError("");
    try {
      await api(`/library/issues/${id}/return`, { method: "PATCH" });
      await Promise.all([loadIssues(memberId), loadBooks()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not return the book.");
    }
  }

  const pager = (
    <div className="aq-pager">
      <span>
        Showing {filteredCount === 0 ? 0 : (page - 1) * pageSize + 1} to {Math.min(page * pageSize, filteredCount)} of {filteredCount} entries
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
  );

  const exports = (onCopy: () => void, onExcel: () => void, onCsv: () => void) => (
    <div className="vb-exports">
      <button type="button" title="Copy" onClick={onCopy}>
        <i className="fa-light fa-copy" />
      </button>
      <button type="button" title="Excel" onClick={onExcel}>
        <i className="fa-light fa-file-excel" />
      </button>
      <button type="button" title="CSV" onClick={onCsv}>
        <i className="fa-light fa-file-csv" />
      </button>
      <button type="button" title="PDF" onClick={() => window.print()}>
        <i className="fa-light fa-file-pdf" />
      </button>
      <button type="button" title="Print" onClick={() => window.print()}>
        <i className="fa-light fa-print" />
      </button>
    </div>
  );

  if (memberId && (member || !ready)) {
    const nameLabel = member?.kind === "Staff" ? "Staff Name" : "Student Name";
    return (
      <section className="vb-page sec-page lb-page bc-page li-page">
        <div className="aq-top">
          <h1>Library Book Issue</h1>
          <nav className="aq-crumb">
            <Link href="/admin">Dashboard</Link>
            <span>|</span>
            <span>Library</span>
            <span>|</span>
            <Link href="/admin/library/issue">Issue/Return Book</Link>
            <span>|</span>
            <strong>Issue Book</strong>
          </nav>
        </div>
        {error ? <p className="esk-login-error">{error}</p> : null}
        <div className="li-detail">
          <div className="li-left">
            <h2 className="li-section">Issue Books</h2>
            <article className="sa-card li-profile">
              <div className="li-banner">
                {member?.photoUrl ? <img alt="" src={member.photoUrl} /> : <i className="fa-solid fa-user" />}
              </div>
              <dl>
                <div>
                  <dt>{nameLabel}</dt>
                  <dd>{member?.name ?? "…"}</dd>
                </div>
                <div>
                  <dt>Member ID</dt>
                  <dd>{member?.memberNo || "—"}</dd>
                </div>
                <div>
                  <dt>Member Type</dt>
                  <dd>{member?.kind ?? "…"}</dd>
                </div>
                <div>
                  <dt>Mobile</dt>
                  <dd>{member?.mobile || "—"}</dd>
                </div>
              </dl>
            </article>
            <form className="sa-card bc-form" onSubmit={(event) => void onIssue(event)}>
              <div className="sa-toolbar">
                <h2>Issue Book</h2>
              </div>
              <label className="sa-field li-book-field">
                <span>
                  Select Book <i>*</i>
                </span>
                <SearchSelect
                  value={bookId}
                  onChange={setBookId}
                  options={bookOptions.map((row) => ({ value: row.id, label: libraryBookOptionLabel(row) }))}
                  placeholder="Select Book *"
                  heading="Select Book"
                />
              </label>
              <label className="sa-field">
                <span>
                  Return Date <i>*</i>
                </span>
                <input type="date" min={today()} value={returnDate} onChange={(event) => setReturnDate(event.target.value)} required />
              </label>
              <div className="bc-save">
                <button className="sa-save" type="submit" disabled={busy}>
                  <i className="fa-solid fa-check" /> {busy ? "Issuing…" : "Issue Book"}
                </button>
              </div>
            </form>
          </div>
          <div className="vb-list aq-card sec-list sm-list bc-list li-issued">
            <div className="sm-list-head print:hidden">
              <h2>Issued Book</h2>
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
              {exports(
                () => exportIssuedBooks(filteredIssues, "copy"),
                () => exportIssuedBooks(filteredIssues, "excel"),
                () => exportIssuedBooks(filteredIssues, "csv"),
              )}
            </div>
            <div className="esk-table-scroll">
              <table className="esk-table aq-table vb-table">
                <thead>
                  <tr>
                    <th>{sortHead("title", "Book Title")}</th>
                    <th>{sortHead("bookNo", "Book Number")}</th>
                    <th>{sortHead("issuedOn", "Issue Date")}</th>
                    <th>{sortHead("dueOn", "Return Date")}</th>
                    <th>{sortHead("status", "Status")}</th>
                    <th>
                      <span className="sec-sort">
                        Action <i className="fa-solid fa-sort" />
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleIssues.length === 0 ? (
                    <tr>
                      <td colSpan={6}>No Data Available In Table</td>
                    </tr>
                  ) : (
                    visibleIssues.map((row) => (
                      <tr key={row.id}>
                        <td>{row.bookTitle}</td>
                        <td>{row.bookNo || ""}</td>
                        <td>{row.issuedOn}</td>
                        <td>{row.dueOn || ""}</td>
                        <td>{libraryIssueStatus(row)}</td>
                        <td>
                          {row.returnedOn ? (
                            ""
                          ) : (
                            <button className="sec-select" type="button" onClick={() => void returnBook(row.id)}>
                              Return Book
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {pager}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="vb-page sec-page lb-page bc-page li-page">
      <div className="aq-top">
        <h1>Issue Books</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Library</span>
          <span>|</span>
          <strong>Issue Books</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-list aq-card sec-list sm-list bc-list li-members">
        <div className="sm-list-head print:hidden">
          <span />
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
          {exports(
            () => exportIssueMembers(filteredMembers, "copy"),
            () => exportIssueMembers(filteredMembers, "excel"),
            () => exportIssueMembers(filteredMembers, "csv"),
          )}
        </div>
        <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>{sortHead("memberNo", "Member ID")}</th>
                <th>{sortHead("name", "Full Name")}</th>
                <th>{sortHead("kind", "Member Type")}</th>
                <th>{sortHead("mobile", "Phone")}</th>
                <th>{sortHead("email", "Email")}</th>
                <th>
                  <span className="sec-sort">
                    Action <i className="fa-solid fa-sort" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleMembers.length === 0 ? (
                <tr>
                  <td colSpan={6}>No Data Available In Table</td>
                </tr>
              ) : (
                visibleMembers.map((row) => (
                  <tr key={row.id}>
                    <td>{row.memberNo || ""}</td>
                    <td>{row.name}</td>
                    <td>{row.kind}</td>
                    <td>{row.mobile || ""}</td>
                    <td>{row.email || ""}</td>
                    <td>
                      <Link className="sec-select" href={`/admin/library/issue?memberId=${row.id}`}>
                        Issue/Return Book
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pager}
      </div>
    </section>
  );
}
