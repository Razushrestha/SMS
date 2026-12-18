"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { BEHAVIOUR_PAGE_SIZE as PAGE_SIZE, type BehaviourIncident as Row } from "@/lib/behaviour";
import { materialCsv } from "@/lib/study-materials";

type SortKey = "name" | "points" | "description";

const emptyForm = { name: "", points: "", negative: false, description: "" };

export default function IncidentsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    setRows(await api<Row[]>("/behaviour/incidents"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) => `${row.name} ${row.points} ${row.description ?? ""}`.toLowerCase().includes(needle))
      : rows.slice();
    return list.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "points") return (a.points - b.points) * dir;
      const left = sortKey === "description" ? a.description ?? "" : a.name;
      const right = sortKey === "description" ? b.description ?? "" : b.name;
      return left.localeCompare(right) * dir;
    });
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

  function sortIcon(key: SortKey) {
    if (sortKey !== key) return "fa-sort";
    return sortDir === "asc" ? "fa-sort-up" : "fa-sort-down";
  }

  function resetForm() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
  }

  function startAdd() {
    resetForm();
    setOpen(true);
    setMenuId(null);
  }

  function startEdit(row: Row) {
    setEditing(row);
    setForm({
      name: row.name,
      points: String(row.points),
      negative: row.negative,
      description: row.description ?? "",
    });
    setFormError("");
    setOpen(true);
    setMenuId(null);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const name = form.name.trim();
    const points = Number(form.points.trim());
    if (!name) {
      setFormError("Title is required.");
      return;
    }
    if (!Number.isInteger(points) || points < 0) {
      setFormError("Point is required.");
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      const body = JSON.stringify({
        name,
        points,
        negative: form.negative,
        description: form.description.trim(),
      });
      if (editing) await api(`/behaviour/incidents/${editing.id}`, { method: "PATCH", body });
      else await api("/behaviour/incidents", { method: "POST", body });
      await load();
      resetForm();
      setOpen(false);
      setPage(1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save the incident.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/behaviour/incidents/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the incident.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["Title", "Point", "Description"], ...filtered.map((row) => [row.name, String(row.points), row.description || "NONE"])],
      format,
      "incidents",
    );
  }

  return (
    <section className="vb-page sec-page uc-page inc-page">
      <div className="aq-top print:hidden">
        <h1>Incidents</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Behaviour Records</span>
          <span>|</span>
          <strong>Incidents</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <div className="vb-list aq-card sec-list sm-list inc-list">
        <div className="inc-toolbar print:hidden">
          <h2>Incident List</h2>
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
          <div className="inc-tools">
            <button className="inc-add" type="button" onClick={startAdd}>
              <i className="fa-solid fa-plus" /> ADD
            </button>
            <div className="vb-exports">
              <button type="button" title="Copy" onClick={() => exportRows("copy")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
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
              <button type="button" title="Columns">
                <i className="fa-light fa-table-columns" />
              </button>
            </div>
          </div>
        </div>
        <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>

        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("name")}>
                    Title <i className={`fa-solid ${sortIcon("name")}`} />
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("points")}>
                    Point <i className={`fa-solid ${sortIcon("points")}`} />
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("description")}>
                    Description <i className={`fa-solid ${sortIcon("description")}`} />
                  </button>
                </th>
                <th>
                  <span className="sec-sort">
                    Actions <i className="fa-solid fa-sort" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={4}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>
                      {row.name}
                      {row.negative ? <span className="inc-neg-tag">Negative</span> : null}
                    </td>
                    <td>{row.points}</td>
                    <td>{row.description?.trim() ? row.description : "NONE"}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button type="button" onClick={() => startEdit(row)}>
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
          {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
        </div>
        <div className="aq-pager print:hidden">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
            entries
          </span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
              ‹
            </button>
            {filtered.length === 0 ? null : <strong>{Math.min(page, pages)}</strong>}
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </div>

      {open ? (
        <div
          className="aq-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inc-modal-title"
          onClick={() => {
            if (!busy) {
              setOpen(false);
              resetForm();
            }
          }}
        >
          <form className="aq-modal inc-modal" onSubmit={(event) => void onSave(event)} onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="inc-modal-title">{editing ? "Edit Incident" : "Add Incident"}</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setOpen(false);
                  resetForm();
                }}
              >
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {formError ? <p className="esk-login-error">{formError}</p> : null}
              <label>
                <span>
                  Title <i>*</i>
                </span>
                <input className={control} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} autoFocus />
              </label>
              <div className="inc-point-row">
                <label>
                  <span>
                    Point <i>*</i>
                  </span>
                  <input
                    className={control}
                    inputMode="numeric"
                    value={form.points}
                    onChange={(event) => setForm((current) => ({ ...current, points: event.target.value.replace(/[^\d]/g, "") }))}
                  />
                </label>
                <button
                  className={`inc-negative${form.negative ? " is-on" : ""}`}
                  type="button"
                  aria-pressed={form.negative}
                  onClick={() => setForm((current) => ({ ...current, negative: !current.negative }))}
                >
                  <span />
                  Is This Negative Incident
                </button>
              </div>
              <label>
                <span>Description</span>
                <textarea
                  className={`${control} inc-desc`}
                  rows={4}
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                />
              </label>
            </div>
            <footer>
              <button
                className="aq-cancel"
                type="button"
                onClick={() => {
                  setOpen(false);
                  resetForm();
                }}
              >
                CANCEL
              </button>
              <button className="esk-btn-primary" type="submit" disabled={busy}>
                {busy ? "SAVING…" : "SAVE"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </section>
  );
}
