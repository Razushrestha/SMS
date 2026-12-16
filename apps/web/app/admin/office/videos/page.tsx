"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { materialCsv } from "@/lib/study-materials";

type Row = {
  id: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  title: string;
  videoLink: string;
  description: string | null;
  uploadedByName: string;
};

type SortKey = "sl" | "title" | "class" | "section" | "link" | "description";
const PAGE_SIZE = 10;
const emptyForm = { classId: "", sectionId: "", title: "", videoLink: "", description: "" };

export default function VideoListPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const sectionOptions = form.classId ? sectionsForClass(classes, form.classId, sections) : [];

  async function load() {
    setRows(await api<Row[]>("/office/videos"));
  }

  useEffect(() => {
    Promise.all([api<ClassOption[]>("/classes"), api<SectionOption[]>("/sections"), load()])
      .then(([classRows, sectionRows]) => {
        setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = (
      needle
        ? rows.filter((row) => `${row.title} ${row.className} ${row.sectionName} ${row.videoLink} ${row.description ?? ""}`.toLowerCase().includes(needle))
        : rows.slice()
    ).sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "class") return a.className.localeCompare(b.className) * dir;
      if (sortKey === "section") return a.sectionName.localeCompare(b.sectionName) * dir;
      if (sortKey === "link") return a.videoLink.localeCompare(b.videoLink) * dir;
      if (sortKey === "description") return (a.description ?? "").localeCompare(b.description ?? "") * dir;
      if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
      return a.title.localeCompare(b.title) * dir;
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

  function pick<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") next.sectionId = "";
      return next;
    });
  }

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setMenuId(null);
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
    setEditing(null);
    setError("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const title = form.title.trim();
    if (!isSchoolTitle(title)) {
      setError(title ? SCHOOL_TITLE_ERROR : "Title is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        classId: form.classId,
        sectionId: form.sectionId,
        title,
        videoLink: form.videoLink.trim(),
        description: form.description.trim(),
      });
      if (editing) await api(`/office/videos/${editing.id}`, { method: "PATCH", body });
      else await api("/office/videos", { method: "POST", body });
      await load();
      closeModal();
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the video.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Row) {
    setEditing(row);
    setForm({
      classId: row.classId,
      sectionId: row.sectionId,
      title: row.title,
      videoLink: row.videoLink,
      description: row.description ?? "",
    });
    setError("");
    setMenuId(null);
    setOpen(true);
  }

  async function deleteItem(row: Row) {
    if (!confirm(`Delete ${row.title}?`)) return;
    setError("");
    try {
      await api(`/office/videos/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) closeModal();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the video.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Title", "Class", "Section", "Video Link", "Description"],
        ...filtered.map((row, index) => [String(index + 1), row.title, row.className, row.sectionName, row.videoLink, row.description ?? ""]),
      ],
      format,
      "video-list",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page sc-page">
      <div className="aq-top print:hidden">
        <h1>Video List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Download Center</span>
          <span>|</span>
          <strong>Video List</strong>
        </nav>
      </div>
      {error && !open ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <div className="vb-list aq-card sec-list sm-list sc-list">
        <div className="sm-list-head print:hidden">
          <h2>Video List</h2>
          <button className="ls-plus" type="button" onClick={openAdd} aria-label="Add video">
            <i className="fa-solid fa-plus" />
          </button>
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
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("sl")}>
                    <i className={`fa-solid fa-sort-${sortKey === "sl" && sortDir === "asc" ? "up" : "down"}`} /> SL
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("title")}>
                    <i className={`fa-solid fa-sort-${sortKey === "title" && sortDir === "asc" ? "up" : "down"}`} /> Title
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("class")}>
                    <i className={`fa-solid fa-sort-${sortKey === "class" && sortDir === "asc" ? "up" : "down"}`} /> Class
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("section")}>
                    <i className={`fa-solid fa-sort-${sortKey === "section" && sortDir === "asc" ? "up" : "down"}`} /> Section
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("link")}>
                    <i className={`fa-solid fa-sort-${sortKey === "link" && sortDir === "asc" ? "up" : "down"}`} /> Video Link
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("description")}>
                    <i className={`fa-solid fa-sort-${sortKey === "description" && sortDir === "asc" ? "up" : "down"}`} /> Description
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
                  <td colSpan={7}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td>{row.title}</td>
                    <td>{row.className}</td>
                    <td>{row.sectionName}</td>
                    <td>
                      <a className="dc-doc" href={row.videoLink} target="_blank" rel="noreferrer">
                        {row.videoLink}
                      </a>
                    </td>
                    <td>{row.description || ""}</td>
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

      {open ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="video-modal-title">
          <form className="aq-modal sc-modal" onSubmit={(event) => void onSave(event)}>
            <header>
              <h2 id="video-modal-title">{editing ? "Edit Video" : "Add Video"}</h2>
              <button type="button" aria-label="Close" onClick={closeModal}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {error ? <p className="esk-login-error">{error}</p> : null}
              <div className="aq-grid-2">
                <label>
                  <span className="vb-label">
                    Class <i>*</i>
                  </span>
                  <select className={control} value={form.classId} onChange={(event) => pick("classId", event.target.value)} required>
                    <option value="">Select Class *</option>
                    {classes.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">
                    Section <i>*</i>
                  </span>
                  <select className={control} value={form.sectionId} onChange={(event) => pick("sectionId", event.target.value)} required>
                    <option value="">Select Section *</option>
                    {sectionOptions.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">
                    Title <i>*</i>
                  </span>
                  <input className={control} value={form.title} onChange={(event) => pick("title", event.target.value)} required />
                </label>
                <label>
                  <span className="vb-label">
                    Video Link <i>*</i>
                  </span>
                  <input className={control} value={form.videoLink} onChange={(event) => pick("videoLink", event.target.value)} required />
                </label>
              </div>
              <label>
                <span className="vb-label">Description</span>
                <textarea className={`${control} vb-textarea`} rows={4} value={form.description} onChange={(event) => pick("description", event.target.value)} />
              </label>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={closeModal}>
                Cancel
              </button>
              <button className="esk-btn-primary" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </section>
  );
}
