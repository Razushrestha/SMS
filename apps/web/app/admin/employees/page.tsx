"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { roleLabel, staffRoles } from "@/lib/school";
import {
  STAFF_DIRECTORY_PAGE_SIZE,
  exportStaffDirectory,
  searchStaffDirectory,
  sortStaffDirectory,
  type StaffDirectoryRow,
  type StaffDirectorySort,
} from "@/lib/staff-directory";

export default function EmployeesPage() {
  const [rows, setRows] = useState<StaffDirectoryRow[]>([]);
  const [role, setRole] = useState("");
  const [staffId, setStaffId] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [applied, setApplied] = useState({ role: "", staffId: "", nameQuery: "" });
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<StaffDirectorySort>("staffCode");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    setRows(await api<StaffDirectoryRow[]>("/employees"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const idNeedle = applied.staffId.trim().toLowerCase();
    const nameNeedle = applied.nameQuery.trim().toLowerCase();
    const listed = rows.filter((row) => {
      if (applied.role && row.staffRole !== applied.role) return false;
      if (idNeedle && !row.staffCode.toLowerCase().includes(idNeedle)) return false;
      if (nameNeedle && !row.name.toLowerCase().includes(nameNeedle)) return false;
      return true;
    });
    return sortStaffDirectory(searchStaffDirectory(listed, quick), sortKey, sortDir);
  }, [rows, applied, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / STAFF_DIRECTORY_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * STAFF_DIRECTORY_PAGE_SIZE, page * STAFF_DIRECTORY_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: StaffDirectorySort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: StaffDirectorySort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function onSearch(event: FormEvent) {
    event.preventDefault();
    setApplied({ role, staffId, nameQuery });
    setPage(1);
    setMenuId(null);
  }

  async function toggleStatus(row: StaffDirectoryRow) {
    const status = row.status === "active" ? "inactive" : "active";
    setError("");
    setNote("");
    try {
      const updated = await api<StaffDirectoryRow>(`/employees/${row.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRows((current) => current.map((item) => (item.id === row.id ? { ...item, ...updated } : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update staff status.");
    }
  }

  async function remove(row: StaffDirectoryRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    setError("");
    setNote("");
    try {
      await api(`/employees/${row.id}`, { method: "DELETE" });
      setNote(`${row.name} was removed.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the employee");
    }
  }

  return (
    <section className="ms-page stl-page">
      <div className="aq-top print:hidden">
        <h1>Staff List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Human Resource</span>
          <span>|</span>
          <strong>Staff List</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <form className="sa-card ms-criteria hw-criteria stl-criteria print:hidden" onSubmit={onSearch}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="sa-add" href="/admin/employees/new">
            <i className="fa-solid fa-plus" /> Add Staff
          </Link>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="stl-filters">
          <label className="sa-field">
            <span>Role</span>
            <select value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="">Role</option>
              {staffRoles.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Search By Staff Id</span>
            <input value={staffId} onChange={(event) => setStaffId(event.target.value)} placeholder="Search By Staff Id" />
          </label>
          <label className="sa-field">
            <span>Search By Name</span>
            <input value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="Search by Name" />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit">
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </form>

      <div className="vb-list aq-card sec-list sm-list ms-list stl-list">
        <div className="sm-list-head print:hidden">
          <h2>Staff List</h2>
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
            <button type="button" title="Copy" onClick={() => exportStaffDirectory(filtered, "copy", "staff-list")}>
              <i className="fa-light fa-copy" />
            </button>
            <button type="button" title="Excel" onClick={() => exportStaffDirectory(filtered, "excel", "staff-list")}>
              <i className="fa-light fa-file-excel" />
            </button>
            <button type="button" title="CSV" onClick={() => exportStaffDirectory(filtered, "csv", "staff-list")}>
              <i className="fa-light fa-file-csv" />
            </button>
            <button type="button" title="Print" onClick={() => window.print()}>
              <i className="fa-light fa-print" />
            </button>
            <button type="button" title="PDF" onClick={() => window.print()}>
              <i className="fa-light fa-file-pdf" />
            </button>
          </div>
        </div>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>{sortHead("staffCode", "Staff No")}</th>
                <th>{sortHead("name", "Name")}</th>
                <th>{sortHead("staffRole", "Role")}</th>
                <th>{sortHead("department", "Department")}</th>
                <th>{sortHead("designation", "Designation")}</th>
                <th>{sortHead("phone", "Mobile")}</th>
                <th>{sortHead("email", "Email")}</th>
                <th>{sortHead("status", "Status")}</th>
                <th>{sortHead("action", "Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9}>No Data Available In Table</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.staffCode}</td>
                    <td>{row.name}</td>
                    <td>{roleLabel(row.staffRole)}</td>
                    <td>{row.department}</td>
                    <td>{row.designation}</td>
                    <td>{row.phone}</td>
                    <td>{row.email}</td>
                    <td>
                      <button
                        className={`clist-switch${row.status === "active" ? " is-on" : ""}`}
                        type="button"
                        aria-label={row.status === "active" ? "Active" : "Inactive"}
                        aria-pressed={row.status === "active"}
                        onClick={() => void toggleStatus(row)}
                      />
                    </td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          SELECT <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <Link href={`/admin/employees/${row.id}`}>View</Link>
                            <Link href={`/admin/employees/${row.id}/edit`}>Edit</Link>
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
        <div className="aq-pager print:hidden">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * STAFF_DIRECTORY_PAGE_SIZE + 1} to{" "}
            {Math.min(page * STAFF_DIRECTORY_PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
