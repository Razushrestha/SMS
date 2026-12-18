"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { SearchSelect } from "@/components/search-select";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { FEES_PAGE_SIZE as PAGE_SIZE } from "@/lib/fees";
import { materialCsv } from "@/lib/study-materials";

type Group = { id: string; name: string };
type Row = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  classId: string | null;
  amount: string;
  frequency: string;
  dueDay: number;
  lateFineType: string;
  lateFineValue: string;
  graceDays: number;
  installments: boolean;
  billMonth: string | null;
  active: boolean;
};

type SortKey = "name" | "group" | "description";

export default function FeesTypePage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [groupId, setGroupId] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    const [plans, categories] = await Promise.all([api<Row[]>("/fees/plans"), api<Group[]>("/fees/categories")]);
    setRows(plans);
    setGroups(categories);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) => `${row.name} ${row.categoryName} ${row.description}`.toLowerCase().includes(needle))
      : rows.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const left = sortKey === "group" ? a.categoryName : sortKey === "description" ? a.description : a.name;
      const right = sortKey === "group" ? b.categoryName : sortKey === "description" ? b.description : b.name;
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
    setGroupId("");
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
    if (!groupId) {
      setError("Fees Group is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        name: title,
        description: description.trim(),
        categoryId: groupId,
        classId: editing?.classId ?? "",
        amount: editing?.amount ?? "0",
        frequency: editing?.frequency ?? "monthly",
        dueDay: editing?.dueDay ?? 10,
        lateFineType: editing?.lateFineType ?? "none",
        lateFineValue: editing?.lateFineValue ?? "0",
        graceDays: editing?.graceDays ?? 0,
        installments: editing?.installments ?? false,
        billMonth: editing?.billMonth ?? "",
        active: editing?.active ?? true,
      });
      if (editing) await api(`/fees/plans/${editing.id}`, { method: "PATCH", body });
      else await api("/fees/plans", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the fees type.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Row) {
    setEditing(row);
    setName(row.name);
    setDescription(row.description ?? "");
    setGroupId(row.categoryId);
    setMenuId(null);
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/fees/plans/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the fees type.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["Name", "Fees Group", "Description"], ...filtered.map((row) => [row.name, row.categoryName, row.description || ""])],
      format,
      "fees-type",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page ct-page scat-page fg-page ft-page">
      <div className="aq-top print:hidden">
        <h1>Fees Type</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Fees</span>
          <span>|</span>
          <strong>Fees Type</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card scat-form">
            <h2>{editing ? "Edit Fees Type" : "Add Fees Type"}</h2>
            <label>
              <span className="vb-label">
                Name <i>*</i>
              </span>
              <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <div>
              <span className="vb-label">
                Fees Group <i>*</i>
              </span>
              <SearchSelect
                value={groupId}
                onChange={setGroupId}
                options={groups.map((group) => ({ value: group.id, label: group.name }))}
                placeholder="Fees Group"
                heading="Fees Group"
              />
            </div>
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
            <h2>Fees Type List</h2>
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
                  <th>{sortHead("group", "Fees Group")}</th>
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
                    <td colSpan={4}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>{row.categoryName}</td>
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
