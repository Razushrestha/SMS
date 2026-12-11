"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { StaffAvatar } from "@/components/staff-avatar";
import { api } from "@/lib/api";
import { roleLabel } from "@/lib/school";

type Employee = {
  id: string;
  staffCode: string;
  name: string;
  phone: string;
  staffRole: string;
  designation?: string;
  photoUrl: string | null;
  status: string;
};

export default function EmployeesPage() {
  const [rows, setRows] = useState<Employee[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setRows(await api<Employee[]>("/employees"));
    setLoading(false);
  }

  useEffect(() => {
    load().catch((err: Error) => {
      setLoading(false);
      setError(err.message);
    });
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      `${row.name} ${row.staffCode ?? ""} ${row.phone} ${row.designation ?? ""} ${roleLabel(row.staffRole)} ${row.staffRole}`.toLowerCase().includes(needle),
    );
  }, [rows, query]);

  async function remove(row: Employee) {
    if (!confirm(`Delete ${row.name}? This cannot be undone.`)) return;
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
    <PageChrome
      icon="fa-light fa-briefcase"
      crumbs={[{ label: "Employees", href: "/admin/employees" }, { label: "All Employees" }]}
      actions={
        <button className="esk-btn-ghost" type="button" onClick={() => void load().catch((err: Error) => setError(err.message))}>
          <i className="fa-light fa-rotate-right" /> Reload
        </button>
      }
    >
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}

      <div className="emp-stat">
        <span className="emp-stat-icon"><i className="fa-light fa-users" /></span>
        <div>
          <strong>{filtered.length}</strong>
          <span>All Employees</span>
        </div>
      </div>

      <div className="emp-toolbar">
        <label>
          Search employee
          <span className="pr-search">
            <i className="fa-light fa-magnifying-glass" />
            <input
              value={query}
              placeholder="Type name, ID or designation..."
              onChange={(event) => setQuery(event.target.value)}
            />
          </span>
        </label>
        <Link className="esk-btn-primary emp-add-btn" href="/admin/employees/new">
          <i className="fa-light fa-plus" /> Add New Employee
        </Link>
      </div>

      {loading && !rows.length ? (
        <div className="esk-empty"><h5>Loading employees…</h5></div>
      ) : (
        <div className="emp-grid">
          {filtered.map((row) => (
            <article key={row.id} className="emp-card">
              <div className="emp-avatar">
                <StaffAvatar src={row.photoUrl} name={row.name} />
              </div>
              <h3>{row.name}</h3>
              <p>{row.designation || roleLabel(row.staffRole)}</p>
              <div className="emp-actions">
                <Link href={`/admin/employees/${row.id}`} aria-label={`View ${row.name}`}><i className="fa-light fa-magnifying-glass" /></Link>
                <Link href={`/admin/employees/${row.id}/edit`} aria-label={`Edit ${row.name}`}><i className="fa-light fa-pen" /></Link>
                <button type="button" aria-label={`Delete ${row.name}`} onClick={() => void remove(row)}>
                  <i className="fa-light fa-trash" />
                </button>
              </div>
            </article>
          ))}
          <Link className="emp-card emp-card-add" href="/admin/employees/new">
            <i className="fa-light fa-plus" />
            <strong>Add New</strong>
          </Link>
        </div>
      )}
    </PageChrome>
  );
}
