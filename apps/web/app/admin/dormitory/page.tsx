"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  DORMITORY_PAGE_SIZE,
  exportDormitories,
  searchDormitories,
  sortDormitories,
  type DormitoryRow,
  type DormitorySort,
  type DormitoryTypeOption,
} from "@/lib/dormitory";

export default function DormitoryPage() {
  const [rows, setRows] = useState<DormitoryRow[]>([]);
  const [types, setTypes] = useState<DormitoryTypeOption[]>([]);
  const [name, setName] = useState("");
  const [typeId, setTypeId] = useState("");
  const [address, setAddress] = useState("");
  const [intake, setIntake] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<DormitoryRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<DormitorySort>("sl");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [dorms, typeRows] = await Promise.all([api<DormitoryRow[]>("/dormitory"), api<DormitoryTypeOption[]>("/dormitory/types")]);
    setRows(dorms);
    setTypes(typeRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const found = searchDormitories(rows, quick);
    if (sortKey === "sl") return sortDir === "asc" ? found : [...found].reverse();
    return sortDormitories(found, sortKey, sortDir);
  }, [rows, quick, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(filtered.length / DORMITORY_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * DORMITORY_PAGE_SIZE, page * DORMITORY_PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: DormitorySort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: DormitorySort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function reset() {
    setEditing(null);
    setName("");
    setTypeId("");
    setAddress("");
    setIntake("");
    setDescription("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !typeId || !address.trim() || !intake.trim()) {
      setError("Dormitory name, type, address, and intake are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        name: name.trim(),
        typeId,
        address: address.trim(),
        intake: Number(intake),
        description: description.trim(),
      });
      if (editing) await api(`/dormitory/${editing.id}`, { method: "PATCH", body });
      else await api("/dormitory", { method: "POST", body });
      await load();
      reset();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the dormitory.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: DormitoryRow) {
    setEditing(row);
    setName(row.name);
    setTypeId(row.typeId ?? "");
    setAddress(row.address ?? "");
    setIntake(String(row.intake ?? ""));
    setDescription(row.description ?? "");
    setMenuId(null);
  }

  async function remove(row: DormitoryRow) {
    if (!confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    try {
      await api(`/dormitory/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the dormitory.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page bc-page tr-page dr-page dl-page">
      <div className="aq-top">
        <h1>Dormitory List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Dormitory</span>
          <span>|</span>
          <strong>Dormitory List</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="sa-card bc-form print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="sa-toolbar">
            <h2>{editing ? "Edit Dormitory" : "Add Dormitory"}</h2>
          </div>
          <label className="sa-field">
            <span>
              Dormitory Name <i>*</i>
            </span>
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Type <i>*</i>
            </span>
            <select value={typeId} onChange={(event) => setTypeId(event.target.value)} required>
              <option value="">Type *</option>
              {types.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Address <i>*</i>
            </span>
            <input value={address} onChange={(event) => setAddress(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Intake <i>*</i>
            </span>
            <input type="number" min={1} step={1} value={intake} onChange={(event) => setIntake(event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>Description</span>
            <textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          <div className="bc-save">
            <button className="sa-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Dormitory"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list bc-list">
          <div className="sm-list-head print:hidden">
            <h2>Dormitory List</h2>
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
              <button type="button" title="Copy" onClick={() => exportDormitories(filtered, "copy", "dormitory")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportDormitories(filtered, "excel", "dormitory")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportDormitories(filtered, "csv", "dormitory")}>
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
                  <th>{sortHead("sl", "SL")}</th>
                  <th>{sortHead("name", "Dormitory Name")}</th>
                  <th>{sortHead("type", "Type")}</th>
                  <th>{sortHead("address", "Address")}</th>
                  <th>{sortHead("intake", "Intake")}</th>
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
                    <td colSpan={6}>No Data Available In Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * DORMITORY_PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.typeName ?? "-"}</td>
                      <td>{row.address ?? "-"}</td>
                      <td>{row.intake ?? 0}</td>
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
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * DORMITORY_PAGE_SIZE + 1} to{" "}
              {Math.min(page * DORMITORY_PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
