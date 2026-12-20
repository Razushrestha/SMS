"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { SearchSelect } from "@/components/search-select";
import { api } from "@/lib/api";
import {
  LIBRARY_MEMBER_PAGE_SIZE,
  LIBRARY_MEMBER_TYPES,
  availableLibraryPeople,
  exportLibraryMembers,
  libraryMemberPersonLabel,
  searchLibraryMembers,
  sortLibraryMembers,
  type LibraryMemberPerson,
  type LibraryMemberRow,
  type LibraryMemberSort,
} from "@/lib/library-members";

export default function LibraryMembersPage() {
  const [rows, setRows] = useState<LibraryMemberRow[]>([]);
  const [students, setStudents] = useState<LibraryMemberPerson[]>([]);
  const [staff, setStaff] = useState<LibraryMemberPerson[]>([]);
  const [memberType, setMemberType] = useState("");
  const [memberId, setMemberId] = useState("");
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<LibraryMemberSort>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [members, people, employees] = await Promise.all([
      api<LibraryMemberRow[]>("/library/members"),
      api<LibraryMemberPerson[]>("/students"),
      api<LibraryMemberPerson[]>("/employees"),
    ]);
    setRows(members);
    setStudents(people);
    setStaff(employees);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const people =
    memberType === "staff"
      ? availableLibraryPeople(staff, rows, "staff")
      : memberType === "student"
        ? availableLibraryPeople(students, rows, "student")
        : [];
  const filtered = useMemo(
    () => sortLibraryMembers(searchLibraryMembers(rows, quick), sortKey, sortDir),
    [rows, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / LIBRARY_MEMBER_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LIBRARY_MEMBER_PAGE_SIZE, page * LIBRARY_MEMBER_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: LibraryMemberSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: LibraryMemberSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!memberType) {
      setError("Member type is required.");
      return;
    }
    if (!memberId) {
      setError("Member ID is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/library/members", { method: "POST", body: JSON.stringify({ memberType, memberId }) });
      setMemberType("");
      setMemberId("");
      await load();
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the member.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelMembership(row: LibraryMemberRow) {
    if (!confirm(`Cancel membership for ${row.name}?`)) return;
    setError("");
    try {
      await api(`/library/members/${row.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the membership.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page bc-page lm-page">
      <div className="aq-top">
        <h1>Add Member</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Library</span>
          <span>|</span>
          <strong>Add Member</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>Add Member</h2>
          </div>
          <label className="sa-field">
            <span>
              Member Type <i>*</i>
            </span>
            <SearchSelect
              value={memberType}
              onChange={(value) => {
                setMemberType(value);
                setMemberId("");
              }}
              options={LIBRARY_MEMBER_TYPES}
              placeholder="Member Type *"
              heading="Select Member Type"
            />
          </label>
          <label className="sa-field">
            <span>
              Member ID <i>*</i>
            </span>
            <SearchSelect
              value={memberId}
              onChange={setMemberId}
              options={people.map((row) => ({ value: row.id, label: libraryMemberPersonLabel(row) }))}
              placeholder={memberType ? "Member ID *" : "Select Member Type first"}
              heading="Select Member"
            />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Member"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Member List</h2>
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
              <button type="button" title="Copy" onClick={() => exportLibraryMembers(filtered, "copy", "library-members")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportLibraryMembers(filtered, "excel", "library-members")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportLibraryMembers(filtered, "csv", "library-members")}>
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
                  <th>{sortHead("name", "Name")}</th>
                  <th>{sortHead("kind", "Member Type")}</th>
                  <th>{sortHead("memberNo", "Member ID")}</th>
                  <th>{sortHead("email", "Email")}</th>
                  <th>{sortHead("mobile", "Mobile")}</th>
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
                    <td colSpan={7}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr key={row.id}>
                      <td>{(page - 1) * LIBRARY_MEMBER_PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.kind}</td>
                      <td>{row.memberNo || ""}</td>
                      <td>{row.email || ""}</td>
                      <td>{row.mobile || ""}</td>
                      <td>
                        <button className="sec-select" type="button" onClick={() => void cancelMembership(row)}>
                          Cancel Membership
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * LIBRARY_MEMBER_PAGE_SIZE + 1} to{" "}
              {Math.min(page * LIBRARY_MEMBER_PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
