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
      className="emp-login-desk"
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
      <section className="sl-card emp-login-card">
        <h1><i className="fa-solid fa-bars" /> Staff Login Credentials</h1>
        <div className="emp-login-list">
          {filtered.map((row) => {
            const draft = drafts[row.id] ?? { username: row.username ?? "", password: "", reveal: false, hasPassword: row.hasPassword };
            return (
              <article className="emp-login-row" key={row.id}>
                <header>
                  <strong>{row.name}</strong>
                  <span>{row.staffCode} · {roleLabel(row.staffRole)}</span>
                </header>
                <div className="emp-login-fields">
                  <label className="sl-pill">
                    <span className="emp-login-field-name">Username</span>
                    <i className="fa-light fa-user" />
                    <input value={draft.username} aria-label={`${row.name} username`} onChange={(event) => patch(row.id, { username: event.target.value })} />
                  </label>
                  <label className="sl-pill">
                    <span className="emp-login-field-name">Password</span>
                    <i className="fa-light fa-lock" />
                    <input
                      type={draft.reveal ? "text" : "password"}
                      value={draft.password}
                      aria-label={`${row.name} password`}
                      placeholder={draft.hasPassword ? "••••••••••" : "Set password"}
                      onChange={(event) => patch(row.id, { password: event.target.value })}
                    />
                    <button type="button" aria-label="Toggle password" onClick={() => patch(row.id, { reveal: !draft.reveal })}>
                      <i className={`fa-light ${draft.reveal ? "fa-eye" : "fa-eye-slash"}`} />
                    </button>
                  </label>
                  <button className="sl-icon emp-login-save" type="button" aria-label={`Save ${row.name}`} onClick={() => void save(row)}>
                    <i className="fa-light fa-floppy-disk" />
                  </button>
                </div>
              </article>
            );
          })}
          {filtered.length === 0 ? <p className="emp-login-empty">No staff matches that search.</p> : null}
        </div>
      </section>
    </PageChrome>
  );
}
