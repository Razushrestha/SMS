"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";

type Section = { id: string; name: string };
type SortDir = "asc" | "desc";

const PAGE_SIZE = 10;

export default function SectionsPage() {
  const [rows, setRows] = useState<Section[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Section | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<Section[]>("/sections"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle ? rows.filter((row) => row.name.toLowerCase().includes(needle)) : rows.slice();
    list.sort((left, right) => left.name.localeCompare(right.name) * (sortDir === "asc" ? 1 : -1));
    return list;
  }, [rows, quick, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function resetForm() {
    setEditing(null);
    setName("");
  }

  async function onSave(event?: FormEvent) {
    event?.preventDefault();
    if (!isSchoolTitle(name)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: name.trim() });
      if (editing) await api(`/sections/${editing.id}`, { method: "PATCH", body });
      else await api("/sections", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the section.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Section) {
    setEditing(row);
    setName(row.name);
    setMenuId(null);
  }

  async function deleteItem(row: Section) {
    setMenuId(null);
    if (!confirm(`Delete section ${row.name}?`)) return;
    setError("");
    try {
      await api(`/sections/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the section.");
    }
  }

  function exportRows(kind: "copy" | "excel" | "csv") {
    const lines = [["Section"], ...filtered.map((row) => [row.name])];
    if (kind === "copy") {
      void navigator.clipboard.writeText(lines.map((line) => line.join("\t")).join("\n"));
      return;
    }
    const csv = lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" }));
    link.download = `sections.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  return (
    <section className="vb-page sec-page">
      <div className="aq-top">
        <h1>Section</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Section</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit Section" : "Add Section"}</h2>
          <label>
            <span className="vb-label">
              Name <i>*</i>
            </span>
            <input
              className={control}
              value={name}
              onChange={(event) => {
                const next = event.target.value;
                setName(next);
                if (next.trim() && !isSchoolTitle(next)) setError(SCHOOL_TITLE_ERROR);
                else if (error === SCHOOL_TITLE_ERROR) setError("");
              }}
              required
            />
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Section" : "Save Section"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list">
          <div className="vb-list-head">
            <h2>Section List</h2>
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
                    <button className="sec-sort" type="button" onClick={() => setSortDir((dir) => (dir === "asc" ? "desc" : "asc"))}>
                      <i className={`fa-solid fa-sort-${sortDir === "asc" ? "down" : "up"}`} /> Section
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
                    <td colSpan={2}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>
                        <div className="sec-pick">
                          <button
                            className="sec-select"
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
