"use client";

import { useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";
import { roleLabel } from "@/lib/school";

type Row = {
  id: string;
  staffCode: string;
  name: string;
  staffRole: string;
  phone: string;
  username: string | null;
  hasPassword: boolean;
};

type Draft = { username: string; password: string; reveal: boolean; hasPassword: boolean };

export default function EmployeeLoginPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    const data = await api<{ rows: Row[] }>("/employees/logins");
    setRows(data.rows);
    setDrafts((current) => {
      const next = { ...current };
      for (const row of data.rows) {
        next[row.id] = {
          username: next[row.id]?.username ?? row.username ?? "",
          password: next[row.id]?.password ?? "",
          reveal: next[row.id]?.reveal ?? false,
          hasPassword: row.hasPassword,
        };
      }
      return next;
    });
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => `${row.name} ${row.staffCode} ${row.username ?? ""} ${roleLabel(row.staffRole)}`.toLowerCase().includes(needle));
  }, [rows, query]);

  function patch(id: string, next: Partial<Draft>) {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...next } }));
  }

  async function save(row: Row) {
    const draft = drafts[row.id];
    if (!draft?.username.trim()) {
      setError("Enter a username.");
      return;
    }
    setError("");
    setNote("");
    try {
      const result = await api<{ username: string; password: string | null; passwordNote: string; hasPassword: boolean }>(
        `/employees/${row.id}/login`,
        { method: "PATCH", body: JSON.stringify({ username: draft.username, password: draft.password }) },
      );
      patch(row.id, { username: result.username, password: result.password ?? "", hasPassword: result.hasPassword, reveal: Boolean(result.password) });
      setNote(`${row.name}: ${result.passwordNote}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the login");
    }
  }

  return (
    <PageChrome
      icon="fa-light fa-lock"
      crumbs={[{ label: "Employees", href: "/admin/employees" }, { label: "Manage Login" }]}
    >
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}
      <div className="emp-toolbar">
        <label>
          Search employee
          <span className="pr-search">
            <i className="fa-light fa-magnifying-glass" />
            <input value={query} placeholder="Type name, ID or username..." onChange={(event) => setQuery(event.target.value)} />
          </span>
        </label>
      </div>
      <section className="sl-card">
        <h1><i className="fa-solid fa-bars" /> Staff Login Credentials</h1>
        <div className="sl-table-wrap">
          <table className="sl-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Designation</th>
                <th>Username</th>
                <th>Password</th>
                <th className="print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const draft = drafts[row.id] ?? { username: row.username ?? "", password: "", reveal: false, hasPassword: row.hasPassword };
                return (
                  <tr key={row.id}>
                    <td>{row.staffCode}</td>
                    <td>{row.name}</td>
                    <td>{roleLabel(row.staffRole)}</td>
                    <td>
                      <label className="sl-pill">
                        <i className="fa-light fa-user" />
                        <input value={draft.username} onChange={(event) => patch(row.id, { username: event.target.value })} />
                      </label>
                    </td>
                    <td>
                      <label className="sl-pill">
                        <i className="fa-light fa-lock" />
                        <input
                          type={draft.reveal ? "text" : "password"}
                          value={draft.password}
                          placeholder={draft.hasPassword ? "••••••••••" : "Set password"}
                          onChange={(event) => patch(row.id, { password: event.target.value })}
                        />
                        <button type="button" aria-label="Toggle password" onClick={() => patch(row.id, { reveal: !draft.reveal })}>
                          <i className={`fa-light ${draft.reveal ? "fa-eye" : "fa-eye-slash"}`} />
                        </button>
                      </label>
                    </td>
                    <td className="print:hidden">
                      <button className="sl-icon" type="button" aria-label={`Save ${row.name}`} onClick={() => void save(row)}>
                        <i className="fa-light fa-floppy-disk" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </PageChrome>
  );
}
