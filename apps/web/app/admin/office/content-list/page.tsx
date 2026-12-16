"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import {
  CONTENT_FILE_HINT,
  documentLabel,
  encodeDownloadFile,
  prettyFileSize,
  type ContentTypeOption,
  type DownloadRow,
} from "@/lib/download-center";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type SortKey = "sl" | "document" | "type" | "size" | "uploaded" | "created";
const PAGE_SIZE = 10;

export default function ContentListPage() {
  const [types, setTypes] = useState<ContentTypeOption[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [rows, setRows] = useState<DownloadRow[]>([]);
  const [nameQuery, setNameQuery] = useState("");
  const [appliedName, setAppliedName] = useState("");
  const [contentTypeId, setContentTypeId] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileData, setFileData] = useState("");
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [editing, setEditing] = useState<DownloadRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("created");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [selected, setSelected] = useState<string[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareClassId, setShareClassId] = useState("");
  const [shareSectionId, setShareSectionId] = useState("");
  const [shareDate, setShareDate] = useState(today());
  const [validUpto, setValidUpto] = useState(today());
  const [shareDescription, setShareDescription] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const shareSections = shareClassId ? sectionsForClass(classes, shareClassId, sections) : [];

  async function load() {
    const [typeRows, classRows, sectionRows, contentRows] = await Promise.all([
      api<ContentTypeOption[]>("/office/content-types"),
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<DownloadRow[]>("/office/contents"),
    ]);
    setTypes(typeRows);
    setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
    setSections(sectionRows);
    setRows(contentRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const name = appliedName.trim().toLowerCase();
    const needle = quick.trim().toLowerCase();
    return rows
      .filter((row) => {
        const document = documentLabel(row).toLowerCase();
        if (name && !document.includes(name) && !row.contentTypeName.toLowerCase().includes(name)) return false;
        if (!needle) return true;
        return `${document} ${row.contentTypeName} ${row.uploadedByName}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (sortKey === "document") return documentLabel(a).localeCompare(documentLabel(b)) * dir;
        if (sortKey === "type") return a.contentTypeName.localeCompare(b.contentTypeName) * dir;
        if (sortKey === "size") return ((a.fileSize ?? 0) - (b.fileSize ?? 0)) * dir;
        if (sortKey === "uploaded") return a.uploadedByName.localeCompare(b.uploadedByName) * dir;
        if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
        return a.createdAt.localeCompare(b.createdAt) * dir;
      });
  }, [rows, appliedName, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const allVisibleSelected = visible.length > 0 && visible.every((row) => selected.includes(row.id));

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "created" ? "desc" : "asc");
    }
  }

  function resetForm() {
    setEditing(null);
    setContentTypeId("");
    setYoutubeUrl("");
    setFileName("");
    setFileData("");
    setFileSize(null);
  }

  async function onFile(file?: File) {
    if (!file) return;
    const encoded = await encodeDownloadFile(file);
    if ("error" in encoded && encoded.error) {
      setError(encoded.error);
      return;
    }
    setError("");
    setFileName(encoded.fileName ?? file.name);
    setFileData(encoded.fileData ?? "");
    setFileSize(encoded.fileSize ?? file.size);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!contentTypeId) {
      setError("Content Type is required.");
      return;
    }
    if (!youtubeUrl.trim() && !fileData && !editing?.fileName) {
      setError("Add a YouTube link or upload a file.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    try {
      const body: Record<string, unknown> = { contentTypeId, youtubeUrl: youtubeUrl.trim() };
      if (fileData) {
        body.fileName = fileName;
        body.fileData = fileData;
        body.fileSize = fileSize;
      }
      if (editing) await api(`/office/contents/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/office/contents", { method: "POST", body: JSON.stringify(body) });
      await load();
      resetForm();
      setMenuId(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: DownloadRow) {
    setEditing(row);
    setContentTypeId(row.contentTypeId);
    setYoutubeUrl(row.youtubeUrl ?? "");
    setFileName(row.fileName ?? "");
    setFileData("");
    setFileSize(row.fileSize);
    setMenuId(null);
  }

  async function deleteItem(row: DownloadRow) {
    if (!confirm(`Delete ${documentLabel(row) || "this item"}?`)) return;
    setError("");
    try {
      await api(`/office/contents/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
      setSelected((current) => current.filter((id) => id !== row.id));
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    }
  }

  async function openItem(row: DownloadRow) {
    if (row.youtubeUrl && !row.fileName) {
      window.open(row.youtubeUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const file = await api<{ name: string | null; data: string }>(`/office/contents/${row.id}/file`);
    const link = document.createElement("a");
    link.href = file.data;
    link.download = file.name || documentLabel(row);
    link.click();
  }

  function pickedRows() {
    const ids = selected.length ? selected : menuId ? [menuId] : [];
    return rows.filter((row) => ids.includes(row.id));
  }

  function openShare() {
    const items = pickedRows();
    if (!items.length) {
      setError("Select at least one item to share.");
      return;
    }
    setShareClassId("");
    setShareSectionId("");
    setShareDate(today());
    setValidUpto(today());
    setShareDescription("");
    setError("");
    setShareOpen(true);
  }

  async function onShare(event: FormEvent) {
    event.preventDefault();
    const items = pickedRows();
    if (!shareClassId || !shareSectionId) {
      setError("Class and section are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      for (const row of items) {
        await api("/office/shared-contents", {
          method: "POST",
          body: JSON.stringify({
            contentId: row.id,
            title: documentLabel(row) || row.contentTypeName,
            classId: shareClassId,
            sectionId: shareSectionId,
            shareDate,
            validUpto,
            description: shareDescription.trim(),
          }),
        });
      }
      setShareOpen(false);
      setSelected([]);
      setNote(`Shared ${items.length} item${items.length === 1 ? "" : "s"} to the class.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share the content.");
    } finally {
      setBusy(false);
    }
  }

  async function generateUrl() {
    const items = pickedRows();
    if (!items.length) {
      setError("Select at least one item to generate a URL.");
      return;
    }
    const lines = items.map((row) => row.youtubeUrl || `${window.location.origin}/api/office/contents/${row.id}/file`);
    await navigator.clipboard.writeText(lines.join("\n"));
    setNote("URL copied.");
    setError("");
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Document", "Content Type", "Size", "Uploaded By", "Created On"],
        ...filtered.map((row, index) => [
          String(index + 1),
          documentLabel(row),
          row.contentTypeName,
          prettyFileSize(row.fileSize),
          row.uploadedByName,
          materialPrettyDate(row.createdAt),
        ]),
      ],
      format,
      "content-list",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page dc-page">
      <div className="aq-top print:hidden">
        <h1>Content</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Download Center</span>
          <span>|</span>
          <strong>Content</strong>
        </nav>
      </div>
      {error && !shareOpen ? <p className="esk-login-error print:hidden">{error}</p> : null}
      {note ? <p className="dc-note print:hidden">{note}</p> : null}

      <form
        className="aq-card os-card dc-search print:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          setAppliedName(nameQuery);
          setPage(1);
        }}
      >
        <h2>Search</h2>
        <label>
          <span className="vb-label">Name</span>
          <input className={control} value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="Name" />
        </label>
        <button className="esk-btn-primary gc-search" type="submit">
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>

      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card">
            <h2>{editing ? "Edit Content" : "Add Content"}</h2>
            <label>
              <span className="vb-label">
                Content Type <i>*</i>
              </span>
              <select className={control} value={contentTypeId} onChange={(event) => setContentTypeId(event.target.value)} required>
                <option value="">Content Type *</option>
                {types.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {types.length === 0 ? (
              <p className="uc-hint">
                Add a type first in <Link href="/admin/office/content-types">Content Type</Link>.
              </p>
            ) : null}
            <label>
              <span className="vb-label">YouTube Link</span>
              <input className={control} value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} />
            </label>
            <p className="dc-or">OR</p>
            <div>
              <div className="vb-file">
                <span>{fileName || "File"}</span>
                <label className="vb-browse">
                  Browse
                  <input type="file" onChange={(event) => void onFile(event.target.files?.[0])} />
                </label>
              </div>
              <p className="uc-hint">{CONTENT_FILE_HINT}</p>
            </div>
          </div>
          <div className="aq-card ls-save-card">
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list dc-list">
          <div className="sm-list-head print:hidden">
            <h2>Content List</h2>
            <div className="dc-actions">
              <button className="dc-chip" type="button" onClick={openShare}>
                Share
              </button>
              <button className="dc-chip" type="button" onClick={() => void generateUrl()}>
                Generate URL
              </button>
            </div>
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
                  <th className="dc-check">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={() =>
                        setSelected((current) =>
                          allVisibleSelected
                            ? current.filter((id) => !visible.some((row) => row.id === id))
                            : [...new Set([...current, ...visible.map((row) => row.id)])],
                        )
                      }
                      aria-label="Select all"
                    />
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("sl")}>
                      <i className={`fa-solid fa-sort-${sortKey === "sl" && sortDir === "asc" ? "up" : "down"}`} /> SL
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("document")}>
                      <i className={`fa-solid fa-sort-${sortKey === "document" && sortDir === "asc" ? "up" : "down"}`} /> Document
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("type")}>
                      <i className={`fa-solid fa-sort-${sortKey === "type" && sortDir === "asc" ? "up" : "down"}`} /> Content Type
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("size")}>
                      <i className={`fa-solid fa-sort-${sortKey === "size" && sortDir === "asc" ? "up" : "down"}`} /> Size
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("uploaded")}>
                      <i className={`fa-solid fa-sort-${sortKey === "uploaded" && sortDir === "asc" ? "up" : "down"}`} /> Uploaded By
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("created")}>
                      <i className={`fa-solid fa-sort-${sortKey === "created" && sortDir === "asc" ? "up" : "down"}`} /> Created On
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
                    <td colSpan={8}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td className="dc-check">
                        <input
                          type="checkbox"
                          checked={selected.includes(row.id)}
                          onChange={() => setSelected((current) => (current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id]))}
                          aria-label={`Select ${documentLabel(row)}`}
                        />
                      </td>
                      <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                      <td>
                        <button className="dc-doc" type="button" onClick={() => void openItem(row)}>
                          {documentLabel(row)}
                        </button>
                      </td>
                      <td>{row.contentTypeName}</td>
                      <td>{prettyFileSize(row.fileSize)}</td>
                      <td>{row.uploadedByName}</td>
                      <td>{materialPrettyDate(row.createdAt)}</td>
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
                              <button
                                type="button"
                                onClick={() => {
                                  setSelected([row.id]);
                                  setMenuId(null);
                                  setShareClassId("");
                                  setShareSectionId("");
                                  setShareDate(today());
                                  setValidUpto(today());
                                  setShareDescription("");
                                  setShareOpen(true);
                                }}
                              >
                                Share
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

      {shareOpen ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="share-modal-title">
          <form className="aq-modal sc-modal" onSubmit={(event) => void onShare(event)}>
            <header>
              <h2 id="share-modal-title">Share Content</h2>
              <button type="button" aria-label="Close" onClick={() => setShareOpen(false)}>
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
                  <select
                    className={control}
                    value={shareClassId}
                    onChange={(event) => {
                      setShareClassId(event.target.value);
                      setShareSectionId("");
                    }}
                    required
                  >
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
                  <select className={control} value={shareSectionId} onChange={(event) => setShareSectionId(event.target.value)} required>
                    <option value="">Select Section *</option>
                    {shareSections.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">
                    Share Date <i>*</i>
                  </span>
                  <input className={control} type="date" value={shareDate} onChange={(event) => setShareDate(event.target.value)} required />
                </label>
                <label>
                  <span className="vb-label">
                    Valid Upto <i>*</i>
                  </span>
                  <input className={control} type="date" value={validUpto} onChange={(event) => setValidUpto(event.target.value)} required />
                </label>
              </div>
              <label>
                <span className="vb-label">Description</span>
                <textarea className={`${control} vb-textarea`} rows={3} value={shareDescription} onChange={(event) => setShareDescription(event.target.value)} />
              </label>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={() => setShareOpen(false)}>
                Cancel
              </button>
              <button className="esk-btn-primary" type="submit" disabled={busy}>
                {busy ? "Sharing…" : "Save"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </section>
  );
}
