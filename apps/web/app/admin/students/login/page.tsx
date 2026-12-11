"use client";

import { useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type LoginRow = {
  id: string;
  registrationNo: string;
  name: string;
  classId: string;
  className: string;
  username: string | null;
  hasPassword: boolean;
  phone: string | null;
};

type Settings = { hiddenColumns: string[]; pageSize: number };
type Draft = { username: string; password: string; reveal: boolean; hasPassword: boolean };

const COLUMNS = [
  { id: "id", label: "ID" },
  { id: "name", label: "Student Name" },
  { id: "className", label: "Class" },
  { id: "username", label: "Username" },
  { id: "password", label: "Password" },
  { id: "actions", label: "Actions" },
] as const;

type Col = (typeof COLUMNS)[number]["id"];
type SortKey = "id" | "name" | "className" | "username";

export default function ManageLoginHubPage() {
  const [rows, setRows] = useState<LoginRow[]>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [settings, setSettings] = useState<Settings>({ hiddenColumns: [], pageSize: 10 });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [nameQuery, setNameQuery] = useState("");
  const [tableQuery, setTableQuery] = useState("");
  const [classId, setClassId] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "id", dir: "asc" });
  const [colsOpen, setColsOpen] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    const [data, rooms] = await Promise.all([
      api<{ settings: Settings; rows: LoginRow[] }>("/students/logins"),
      api<Array<{ id: string; name: string }>>("/classes"),
    ]);
    setSettings({
      hiddenColumns: data.settings.hiddenColumns ?? [],
      pageSize: data.settings.pageSize || 10,
    });
    setRows(data.rows);
    setClasses(rooms);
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

  const hidden = new Set(settings.hiddenColumns);
  function shown(id: Col) {
    return !hidden.has(id);
  }

  const filtered = useMemo(() => {
    const name = nameQuery.trim().toLowerCase();
    const table = tableQuery.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (classId && row.classId !== classId) return false;
      if (name && !row.name.toLowerCase().includes(name) && !row.registrationNo.toLowerCase().includes(name)) return false;
      if (table) {
        const hay = `${row.registrationNo} ${row.name} ${row.className} ${row.username ?? ""}`.toLowerCase();
        if (!hay.includes(table)) return false;
      }
      return true;
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const left = sort.key === "id" ? a.registrationNo : sort.key === "username" ? a.username ?? "" : a[sort.key];
      const right = sort.key === "id" ? b.registrationNo : sort.key === "username" ? b.username ?? "" : b[sort.key];
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * dir;
    });
  }, [rows, nameQuery, tableQuery, classId, sort]);

  const pageSize = settings.pageSize;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    setSort((current) => (current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
  }

  function patchDraft(id: string, partial: Partial<Draft>) {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...partial } }));
  }

  async function persistSettings(next: Settings) {
    setSettings(next);
    await api("/students/logins/settings", { method: "PATCH", body: JSON.stringify(next) }).catch(() => undefined);
  }

  async function saveRow(row: LoginRow) {
    setError("");
    setNote("");
    const draft = drafts[row.id];
    try {
      const saved = await api<{ username: string; password: string | null; passwordNote: string }>(`/students/${row.id}/login`, {
        method: "PATCH",
        body: JSON.stringify({ username: draft.username, password: draft.password }),
      });
      patchDraft(row.id, {
        username: saved.username,
        password: saved.password ?? "",
        reveal: Boolean(saved.password),
        hasPassword: true,
      });
      setNote(saved.passwordNote);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save login");
    }
  }

  async function sendRow(row: LoginRow) {
    setError("");
    setNote("");
    const draft = drafts[row.id];
    try {
      const result = await api<{ phone: string; status: string }>(`/students/${row.id}/login/sms`, {
        method: "POST",
        body: JSON.stringify(draft.password ? { password: draft.password } : {}),
      });
      setNote(`Login SMS saved for ${result.phone}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send login SMS");
    }
  }

  function exportRows(kind: "copy" | "csv" | "excel") {
    const headers = ["ID", "Student Name", "Class", "Username"];
    const lines = [headers.join(kind === "copy" ? "\t" : ",")];
    for (const row of filtered) {
      const draft = drafts[row.id];
      const cells = [row.registrationNo, row.name, row.className, draft?.username || row.username || ""];
      lines.push(kind === "copy" ? cells.join("\t") : cells.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","));
    }
    const text = lines.join("\n");
    if (kind === "copy") {
      void navigator.clipboard.writeText(text);
      setNote("Copied table to clipboard. Passwords are not copied.");
      return;
    }
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = kind === "excel" ? "student-logins.xls" : "student-logins.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function toggleColumn(id: Col) {
    const nextHidden = hidden.has(id) ? settings.hiddenColumns.filter((item) => item !== id) : [...settings.hiddenColumns, id];
    void persistSettings({ ...settings, hiddenColumns: nextHidden });
  }

  return (
    <PageChrome icon="fa-light fa-key" crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Student Login Credentials" }]}>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <div className="sl-filters print:hidden">
        <label>
          Search student
          <span className="sl-search">
            <i className="fa-light fa-magnifying-glass" />
            <input value={nameQuery} placeholder="Type student name..." onChange={(event) => { setNameQuery(event.target.value); setPage(1); }} />
          </span>
        </label>
        <label>
          Filter by class
          <select value={classId} onChange={(event) => { setClassId(event.target.value); setPage(1); }}>
            <option value="">-- Select class --</option>
            {classes.map((room) => (
              <option key={room.id} value={room.id}>{room.name}</option>
            ))}
          </select>
        </label>
        <div className="sl-chips">
          <span><i className="fa-light fa-users" /> {filtered.length} Students</span>
          <span><i className="fa-light fa-graduation-cap" /> {classId ? classes.find((room) => room.id === classId)?.name : "All Classes"}</span>
          <button type="button" onClick={() => { setNameQuery(""); setClassId(""); setTableQuery(""); setPage(1); }}>
            <i className="fa-light fa-rotate-right" /> Show All
          </button>
        </div>
      </div>

      <section className="sl-card">
        <h1><i className="fa-solid fa-bars" /> Student Login Credentials</h1>
        <div className="sl-toolbar print:hidden">
          <div className="sl-exports">
            <button type="button" onClick={() => exportRows("copy")}>Copy</button>
            <button type="button" onClick={() => exportRows("csv")}>CSV</button>
            <button type="button" onClick={() => exportRows("excel")}>Excel</button>
            <button type="button" onClick={() => window.print()}>PDF</button>
            <button type="button" onClick={() => window.print()}>Print</button>
            <div className="sl-cols">
              <button type="button" className="dark" onClick={() => setColsOpen((open) => !open)}>Column visibility</button>
              {colsOpen ? (
                <ul>
                  {COLUMNS.map((column) => (
                    <li key={column.id}>
                      <label>
                        <input type="checkbox" checked={shown(column.id)} onChange={() => toggleColumn(column.id)} />
                        {column.label}
                      </label>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
          <label className="sl-table-search">
            Search:
            <input value={tableQuery} onChange={(event) => { setTableQuery(event.target.value); setPage(1); }} />
          </label>
        </div>

        <div className="sl-table-wrap">
          <table className="sl-table">
            <thead>
              <tr>
                {shown("id") ? <th><button type="button" onClick={() => toggleSort("id")}>ID</button></th> : null}
                {shown("name") ? <th><button type="button" onClick={() => toggleSort("name")}>Student Name</button></th> : null}
                {shown("className") ? <th><button type="button" onClick={() => toggleSort("className")}>Class</button></th> : null}
                {shown("username") ? <th><button type="button" onClick={() => toggleSort("username")}>Username</button></th> : null}
                {shown("password") ? <th>Password</th> : null}
                {shown("actions") ? <th className="print:hidden">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => {
                const draft = drafts[row.id] ?? { username: row.username ?? "", password: "", reveal: false, hasPassword: row.hasPassword };
                return (
                  <tr key={row.id}>
                    {shown("id") ? <td>{row.registrationNo}</td> : null}
                    {shown("name") ? <td>{row.name}</td> : null}
                    {shown("className") ? <td>{row.className}</td> : null}
                    {shown("username") ? (
                      <td>
                        <label className="sl-pill">
                          <i className="fa-light fa-user" />
                          <input value={draft.username} onChange={(event) => patchDraft(row.id, { username: event.target.value })} />
                        </label>
                      </td>
                    ) : null}
                    {shown("password") ? (
                      <td>
                        <label className="sl-pill">
                          <i className="fa-light fa-lock" />
                          <input
                            type={draft.reveal ? "text" : "password"}
                            value={draft.password}
                            placeholder={draft.hasPassword ? "••••••••••" : "Set password"}
                            onChange={(event) => patchDraft(row.id, { password: event.target.value })}
                          />
                          <button type="button" aria-label="Toggle password" onClick={() => patchDraft(row.id, { reveal: !draft.reveal })}>
                            <i className={`fa-light ${draft.reveal ? "fa-eye" : "fa-eye-slash"}`} />
                          </button>
                        </label>
                      </td>
                    ) : null}
                    {shown("actions") ? (
                      <td className="print:hidden">
                        <button className="sl-icon" type="button" aria-label={`Save ${row.name}`} onClick={() => void saveRow(row)}>
                          <i className="fa-light fa-floppy-disk" />
                        </button>
                        <button className="sl-icon" type="button" aria-label={`Message ${row.name}`} onClick={() => void sendRow(row)}>
                          <i className="fa-light fa-envelope" />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="sl-pager print:hidden">
          <p>Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1} to {Math.min(page * pageSize, filtered.length)} of {filtered.length} entries</p>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <strong>{page}</strong>
            <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        </div>
      </section>
    </PageChrome>
  );
}
