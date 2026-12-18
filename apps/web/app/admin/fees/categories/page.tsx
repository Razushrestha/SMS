"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { FEES_PAGE_SIZE as PAGE_SIZE } from "@/lib/fees";
import { materialCsv } from "@/lib/study-materials";

type Row = {
  id: string;
  name: string;
  description: string;
  kind: string;
  defaultAmount: string;
  active: boolean;
  classIds: string[];
};

type SortKey = "name" | "description";

export default function FeesGroupPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    setRows(await api<Row[]>("/fees/categories"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) => `${row.name} ${row.description}`.toLowerCase().includes(needle))
      : rows.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const left = sortKey === "description" ? a.description : a.name;
      const right = sortKey === "description" ? b.description : b.name;
      return left.localeCompare(right, undefined, { numeric: true }) * dir;
    });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: SortKey, label: string) {
    const icon = sortKey !== key ? "fa-sort" : sortDir === "asc" ? "fa-sort-up" : "fa-sort-down";
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid ${icon}`} />
      </button>
    );
  }

  function resetForm() {
    setEditing(null);
    setName("");
    setDescription("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const title = name.trim();
    if (!title) {
      setError("Name is required.");
      return;
    }
    if (!isSchoolTitle(title)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        name: title,
        description: description.trim(),
        kind: editing?.kind ?? "recurring",
        defaultAmount: editing?.defaultAmount ?? "0",
        active: editing?.active ?? true,
        classIds: editing?.classIds ?? [],
      });
      if (editing) await api(`/fees/categories/${editing.id}`, { method: "PATCH", body });
      else await api("/fees/categories", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the fees group.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Row) {
    setEditing(row);
    setName(row.name);
    setDescription(row.description ?? "");
    setMenuId(null);
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/fees/categories/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the fees group.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["Name", "Description"], ...filtered.map((row) => [row.name, row.description || ""])],
      format,
      "fees-group",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page ct-page scat-page fg-page">
      <div className="aq-top print:hidden">
        <h1>Fees Group</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Fees</span>
          <span>|</span>
          <strong>Fees Group</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card scat-form">
            <h2>{editing ? "Edit Fees Group" : "Add Fees Group"}</h2>
            <label>
              <span className="vb-label">
                Name <i>*</i>
              </span>
              <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <label>
              <span className="vb-label">Description</span>
              <textarea className={`${control} fg-desc`} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
            <div className="fg-save">
              <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
                <i className="fa-solid fa-check" /> {busy ? "SAVING…" : "SAVE"}
              </button>
              {editing ? (
                <button className="aq-cancel" type="button" onClick={resetForm}>
                  CANCEL
                </button>
              ) : null}
            </div>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list ct-list">
          <div className="sm-list-head print:hidden">
            <h2>Fees Group List</h2>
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
          <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>{sortHead("name", "Name")}</th>
                  <th>{sortHead("description", "Description")}</th>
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
                    <td colSpan={3}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>{row.description || "—"}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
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
