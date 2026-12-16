"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { materialCsv } from "@/lib/study-materials";

type Row = {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  parentName: string | null;
  position: number;
  status: string;
  icon: string | null;
  thumbnail: string | null;
};

type SortKey = "sl" | "name" | "parent" | "position" | "description" | "status";

const PAGE_SIZE = 10;
const emptyForm = {
  name: "",
  description: "",
  parentId: "",
  position: "",
  status: "active",
  icon: "",
  thumbnail: "",
};

export default function CourseCategoryPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("position");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    setRows(await api<Row[]>("/learning/course-categories"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (!needle) return true;
        return `${row.name} ${row.parentName ?? ""} ${row.description ?? ""}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (sortKey === "name") return a.name.localeCompare(b.name) * dir;
        if (sortKey === "parent") return (a.parentName ?? "").localeCompare(b.parentName ?? "") * dir;
        if (sortKey === "description") return (a.description ?? "").localeCompare(b.description ?? "") * dir;
        if (sortKey === "status") return a.status.localeCompare(b.status) * dir;
        if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
        return (a.position - b.position) * dir;
      });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const parents = rows.filter((row) => row.id !== editing?.id);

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

  async function onFile(key: "icon" | "thumbnail", file?: File) {
    if (!file) return;
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setError("Images must be jpg, jpeg, png, or webp.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Image must be 2 MB or smaller.");
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    setForm((current) => ({ ...current, [key]: `data:${file.type || "image/png"};base64,${btoa(binary)}` }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const title = form.name.trim();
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
        description: form.description.trim(),
        parentId: form.parentId,
        position: form.position,
        status: form.status,
        icon: form.icon,
        thumbnail: form.thumbnail,
      });
      if (editing) await api(`/learning/course-categories/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/course-categories", { method: "POST", body });
      await load();
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the category.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Row) {
    setEditing(row);
    setForm({
      name: row.name,
      description: row.description ?? "",
      parentId: row.parentId ?? "",
      position: row.position ? String(row.position) : "",
      status: row.status || "active",
      icon: row.icon ?? "",
      thumbnail: row.thumbnail ?? "",
    });
    setMenuId(null);
    setError("");
  }

  async function toggleStatus(row: Row) {
    setError("");
    try {
      await api(`/learning/course-categories/${row.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: row.status === "active" ? "inactive" : "active" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the category.");
    }
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/learning/course-categories/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the category.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Name", "Parent", "Position", "Description", "Status"],
        ...filtered.map((row, index) => [String(index + 1), row.name, row.parentName ?? "", String(row.position), row.description ?? "", row.status]),
      ],
      format,
      "course-categories",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page ct-page cc-page">
      <div className="aq-top print:hidden">
        <h1>Course Category</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Course Category</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card">
            <h2>{editing ? "Edit Course Category" : "Add Course Category"}</h2>
            <label>
              <span className="vb-label">
                Name <i>*</i>
              </span>
              <input className={control} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required />
            </label>
            <label>
              <span className="vb-label">Description</span>
              <input className={control} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Description" />
            </label>
            <label>
              <span className="vb-label">Parent Category</span>
              <select className={control} value={form.parentId} onChange={(event) => setForm((current) => ({ ...current, parentId: event.target.value }))}>
                <option value="">Parent Category</option>
                {parents.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="vb-label">Position Order</span>
              <input className={control} value={form.position} onChange={(event) => setForm((current) => ({ ...current, position: event.target.value }))} placeholder="Position Order" />
            </label>
            <label>
              <span className="vb-label">Status</span>
              <select className={control} value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <div>
              <span className="vb-label">Icon</span>
              <div className="vb-file">
                <span>{form.icon ? "Image selected" : "Browse Image File"}</span>
                <label className="vb-browse">
                  Browse
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void onFile("icon", event.target.files?.[0])} />
                </label>
              </div>
              <p className="cc-hint">Recommended size 20px × 20px</p>
            </div>
            <div>
              <span className="vb-label">Thumbnail Image</span>
              <div className="vb-file">
                <span>{form.thumbnail ? "Image selected" : "Browse File"}</span>
                <label className="vb-browse">
                  Browse
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void onFile("thumbnail", event.target.files?.[0])} />
                </label>
              </div>
              <p className="cc-hint">Recommended size 140px × 330px</p>
            </div>
          </div>
          <div className="aq-card ls-save-card">
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Category"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list ct-list">
          <div className="sm-list-head print:hidden">
            <h2>Course Category</h2>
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
                  {(
                    [
                      ["sl", "SL"],
                      ["name", "Name"],
                      ["parent", "Parent"],
                      ["position", "Position"],
                      ["description", "Description"],
                    ] as Array<[SortKey, string]>
                  ).map(([key, label]) => (
                    <th key={key}>
                      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
                        <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} /> {label}
                      </button>
                    </th>
                  ))}
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Icon
                    </span>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Thumbnail Image
                    </span>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("status")}>
                      <i className={`fa-solid fa-sort-${sortKey === "status" && sortDir === "asc" ? "up" : "down"}`} /> Status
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
                    <td colSpan={9}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.parentName || ""}</td>
                      <td>{row.position || ""}</td>
                      <td>{row.description || ""}</td>
                      <td>{row.icon ? <img className="cc-thumb is-icon" src={row.icon} alt="" /> : null}</td>
                      <td>{row.thumbnail ? <img className="cc-thumb" src={row.thumbnail} alt="" /> : null}</td>
                      <td>
                        <button
                          className={`clist-switch${row.status === "active" ? " is-on" : ""}`}
                          type="button"
                          aria-pressed={row.status === "active"}
                          onClick={() => void toggleStatus(row)}
                        />
                      </td>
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
              {filtered.length === 0 ? null : <strong>{Math.min(page, pages)}</strong>}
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
