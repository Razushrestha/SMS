"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";

type Kind = "theory" | "practical";
type Subject = { id: string; name: string; kind: Kind; code: string; optional?: boolean };
type SortKey = "name" | "kind" | "code";

const PAGE_SIZE = 10;
const emptyForm = { name: "", kind: "theory" as Kind, code: "", optional: false };

function kindLabel(kind: string) {
  return kind === "practical" ? "Practical" : "Theory";
}

export default function SubjectsPage() {
  const [rows, setRows] = useState<Subject[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<Subject[]>("/subject-catalog"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter(
          (row) =>
            row.name.toLowerCase().includes(needle) ||
            row.code.toLowerCase().includes(needle) ||
            kindLabel(row.kind).toLowerCase().includes(needle),
        )
      : rows.slice();
    list.sort((left, right) => {
      const a = sortKey === "kind" ? kindLabel(left.kind) : left[sortKey];
      const b = sortKey === "kind" ? kindLabel(right.kind) : right[sortKey];
      return a.localeCompare(b, undefined, { numeric: true }) * (sortDir === "asc" ? 1 : -1);
    });
    return list;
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
    setForm(emptyForm);
  }

  async function onSave(event?: FormEvent) {
    event?.preventDefault();
    if (!isSchoolTitle(form.name) || !isSchoolTitle(form.code)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        kind: form.kind,
        code: form.code.trim(),
        optional: form.optional,
      });
      if (editing) await api(`/subject-catalog/${editing.id}`, { method: "PATCH", body });
      else await api("/subject-catalog", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the subject.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Subject) {
    setEditing(row);
    setForm({
      name: row.name,
      kind: row.kind === "practical" ? "practical" : "theory",
      code: row.code,
      optional: Boolean(row.optional),
    });
    setMenuId(null);
  }

  async function deleteItem(row: Subject) {
    setMenuId(null);
    if (!confirm(`Delete subject ${row.name}?`)) return;
    setError("");
    try {
      await api(`/subject-catalog/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the subject.");
    }
  }

  function exportRows(kind: "copy" | "excel" | "csv") {
    const lines = [
      ["SL", "Subject", "Subject Type", "Subject Code"],
      ...filtered.map((row, index) => [String(index + 1), row.name, kindLabel(row.kind), row.code]),
    ];
    if (kind === "copy") {
      void navigator.clipboard.writeText(lines.map((line) => line.join("\t")).join("\n"));
      return;
    }
    const csv = lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" }));
    link.download = `subjects.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  return (
    <section className="vb-page sec-page">
      <div className="aq-top">
        <h1>Subject</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Subject</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit Subject" : "Add Subject"}</h2>
          <label>
            <span className="vb-label">
              Subject Name <i>*</i>
            </span>
            <input
              className={control}
              value={form.name}
              onChange={(event) => {
                const next = event.target.value;
                setForm((current) => ({ ...current, name: next }));
                if (next.trim() && !isSchoolTitle(next)) setError(SCHOOL_TITLE_ERROR);
                else if (error === SCHOOL_TITLE_ERROR) setError("");
              }}
              required
            />
          </label>
          <div className="vb-radios">
            <label>
              <input
                type="radio"
                name="kind"
                checked={form.kind === "theory"}
                onChange={() => setForm((current) => ({ ...current, kind: "theory" }))}
              />
              Theory
            </label>
            <label>
              <input
                type="radio"
                name="kind"
                checked={form.kind === "practical"}
                onChange={() => setForm((current) => ({ ...current, kind: "practical" }))}
              />
              Practical
            </label>
          </div>
          <label>
            <span className="vb-label">
              Subject Code <i>*</i>
            </span>
            <input
              className={control}
              value={form.code}
              onChange={(event) => {
                const next = event.target.value;
                setForm((current) => ({ ...current, code: next }));
                if (next.trim() && !isSchoolTitle(next)) setError(SCHOOL_TITLE_ERROR);
                else if (error === SCHOOL_TITLE_ERROR) setError("");
              }}
              required
            />
          </label>
          <label className="os-check">
            <input
              type="checkbox"
              checked={form.optional}
              onChange={(event) => setForm((current) => ({ ...current, optional: event.target.checked }))}
            />
            Optional
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Subject" : "Save Subject"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list">
          <div className="vb-list-head">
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
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> SL
                    </span>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("name")}>
                      <i className={`fa-solid fa-sort-${sortKey === "name" && sortDir === "desc" ? "up" : "down"}`} /> Subject
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("kind")}>
                      <i className={`fa-solid fa-sort-${sortKey === "kind" && sortDir === "desc" ? "up" : "down"}`} /> Subject Type
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("code")}>
                      <i className={`fa-solid fa-sort-${sortKey === "code" && sortDir === "desc" ? "up" : "down"}`} /> Subject Code
                    </button>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Action
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{kindLabel(row.kind)}</td>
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
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              <strong>{Math.min(page, pages)}</strong>
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
          <button className="os-fab" type="button" onClick={() => void onSave()} disabled={busy} title="Save">
            <i className="fa-solid fa-floppy-disk" />
          </button>
        </div>
      </div>
    </section>
  );
}
