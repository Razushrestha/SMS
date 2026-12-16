"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";

type Postal = {
  id: string;
  toTitle: string;
  referenceNo: string;
  address: string;
  note: string;
  fromTitle: string;
  dispatchDate: string | null;
  fileName: string | null;
};

type SortKey = "toTitle" | "referenceNo" | "address" | "fromTitle" | "note" | "dispatchDate";

const PAGE_SIZE = 10;
const FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "text/plain",
];

const COLUMNS = [
  { id: "toTitle", label: "To Title", sort: "toTitle" as SortKey },
  { id: "referenceNo", label: "Reference No", sort: "referenceNo" as SortKey },
  { id: "address", label: "Address", sort: "address" as SortKey },
  { id: "fromTitle", label: "From Title", sort: "fromTitle" as SortKey },
  { id: "note", label: "Note", sort: "note" as SortKey },
  { id: "dispatchDate", label: "Date", sort: "dispatchDate" as SortKey },
  { id: "actions", label: "Actions" },
];

function ordinal(day: number) {
  if (day % 10 === 1 && day % 100 !== 11) return `${day}st`;
  if (day % 10 === 2 && day % 100 !== 12) return `${day}nd`;
  if (day % 10 === 3 && day % 100 !== 13) return `${day}rd`;
  return `${day}th`;
}

function prettyDate(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${ordinal(day)}\n${months[month - 1]},\n${year}`;
}

const emptyForm = {
  toTitle: "",
  referenceNo: "",
  address: "",
  note: "",
  fromTitle: "",
  dispatchDate: today(),
  fileName: "",
  fileData: "",
};

export default function PostalDispatchPage() {
  const [rows, setRows] = useState<Postal[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Postal | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("dispatchDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [colsOpen, setColsOpen] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);

  async function load() {
    setRows(await api<Postal[]>("/office/postal-dispatch"));
    setLoading(false);
  }

  useEffect(() => {
    load().catch((err: Error) => {
      setError(err.message);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) =>
          `${row.fromTitle} ${row.toTitle} ${row.referenceNo} ${row.address} ${row.note}`.toLowerCase().includes(needle),
        )
      : [...rows];
    list.sort((a, b) => {
      const left = String(a[sortKey] ?? "").toLowerCase();
      const right = String(b[sortKey] ?? "").toLowerCase();
      const cmp = left.localeCompare(right, undefined, { numeric: true });
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const shown = (id: string) => !hidden.includes(id);

  function pick<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function exportRows(kind: "copy" | "csv" | "excel") {
    const headers = ["To Title", "Reference No", "Address", "From Title", "Note", "Date"];
    const lines = filtered.map((row) => [
      row.toTitle,
      row.referenceNo,
      row.address,
      row.fromTitle,
      row.note,
      row.dispatchDate?.slice(0, 10) ?? "",
    ]);
    const text = [headers, ...lines].map((line) => line.join("\t")).join("\n");
    if (kind === "copy") {
      void navigator.clipboard.writeText(text);
      return;
    }
    const csv = [headers, ...lines].map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `postal-dispatch.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  async function onFile(file: File | undefined) {
    if (!file) {
      pick("fileName", "");
      pick("fileData", "");
      return;
    }
    if (!FILE_TYPES.includes(file.type) && !/\.(pdf|doc|docx|jpe?g|png|txt)$/i.test(file.name)) {
      setError("PDF, DOC, DOCX, JPG, JPEG, PNG, TXT are allowed for upload.");
      return;
    }
    if (file.size > 200 * 1024) {
      setError("File must be 200 KB or smaller.");
      return;
    }
    const data = await file.arrayBuffer();
    const bytes = new Uint8Array(data);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    pick("fileName", file.name);
    pick("fileData", `data:${file.type || "application/octet-stream"};base64,${btoa(binary)}`);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editing) await api(`/office/postal-dispatch/${editing.id}`, { method: "PATCH", body: JSON.stringify(form) });
      else await api("/office/postal-dispatch", { method: "POST", body: JSON.stringify(form) });
      await load();
      setEditing(null);
      setForm({ ...emptyForm, dispatchDate: today() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save postal dispatch.");
    } finally {
      setBusy(false);
    }
  }

  async function onAction(row: Postal, action: string) {
    if (!action) return;
    setError("");
    try {
      if (action === "edit") {
        setEditing(row);
        setForm({
          toTitle: row.toTitle,
          referenceNo: row.referenceNo,
          address: row.address,
          note: row.note,
          fromTitle: row.fromTitle,
          dispatchDate: row.dispatchDate?.slice(0, 10) || today(),
          fileName: row.fileName ?? "",
          fileData: "",
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (action === "file") {
        const file = await api<{ fileName: string | null; fileData: string }>(`/office/postal-dispatch/${row.id}/file`);
        const link = document.createElement("a");
        link.href = file.fileData;
        link.download = file.fileName || "postal-dispatch";
        link.click();
      }
      if (action === "delete") {
        if (!confirm(`Delete postal dispatch ${row.referenceNo}?`)) return;
        await api(`/office/postal-dispatch/${row.id}`, { method: "DELETE" });
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update postal dispatch.");
    }
  }

  return (
    <section className="vb-page">
      <div className="aq-top">
        <h1>Postal Dispatch</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>Postal Dispatch</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={onSave}>
          <h2>{editing ? "Edit Postal Dispatch" : "Add Postal Dispatch"}</h2>
          <label>
            <span className="vb-label">To title <i>*</i></span>
            <input className={control} value={form.toTitle} onChange={(event) => pick("toTitle", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Reference no <i>*</i></span>
            <input className={control} value={form.referenceNo} onChange={(event) => pick("referenceNo", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Address <i>*</i></span>
            <input className={control} value={form.address} onChange={(event) => pick("address", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Note <i>*</i></span>
            <textarea className={`${control} vb-textarea`} value={form.note} onChange={(event) => pick("note", event.target.value)} rows={4} required />
          </label>
          <label>
            <span className="vb-label">From title <i>*</i></span>
            <input className={control} value={form.fromTitle} onChange={(event) => pick("fromTitle", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Date</span>
            <input className={control} type="date" value={form.dispatchDate} onChange={(event) => pick("dispatchDate", event.target.value)} />
          </label>
          <label>
            <span className="vb-label">File</span>
            <span className="vb-file">
              <span>{form.fileName || "File"}</span>
              <label className="vb-browse">
                Browse
                <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt" onChange={(event) => void onFile(event.target.files?.[0])} />
              </label>
            </span>
            <em>(PDF, DOC, DOCX, JPG, JPEG, PNG, TXT are allowed for upload.)</em>
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Postal Dispatch"}
          </button>
        </form>

        <div className="vb-list aq-card">
          <div className="vb-list-head">
            <h2>Postal Dispatch List</h2>
            <label className="aq-quick">
              <i className="fa-light fa-magnifying-glass" />
              <input value={quick} onChange={(event) => { setQuick(event.target.value); setPage(1); }} placeholder="Quick search" />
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
              <div className="vb-cols">
                <button type="button" title="Columns" onClick={() => setColsOpen((open) => !open)}>
                  <i className="fa-light fa-table-columns" />
                </button>
                {colsOpen ? (
                  <ul>
                    {COLUMNS.filter((column) => column.id !== "actions").map((column) => (
                      <li key={column.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={shown(column.id)}
                            onChange={() => setHidden((current) => (current.includes(column.id) ? current.filter((id) => id !== column.id) : [...current, column.id]))}
                          />
                          {column.label}
                        </label>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  {COLUMNS.map((column) =>
                    shown(column.id) ? (
                      <th key={column.id}>
                        {column.sort ? (
                          <button type="button" onClick={() => toggleSort(column.sort!)}>
                            {column.label}
                            <i className={`fa-solid fa-sort${sortKey === column.sort ? (sortDir === "asc" ? "-up" : "-down") : ""}`} />
                          </button>
                        ) : (
                          column.label
                        )}
                      </th>
                    ) : null,
                  )}
                </tr>
              </thead>
              <tbody>
                {loading || visible.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNS.filter((column) => shown(column.id)).length}>
                      {loading ? "Processing..." : "No Data Available in Table"}
                    </td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr key={row.id}>
                      {shown("toTitle") ? <td>{row.toTitle}</td> : null}
                      {shown("referenceNo") ? <td>{row.referenceNo}</td> : null}
                      {shown("address") ? <td>{row.address}</td> : null}
                      {shown("fromTitle") ? <td>{row.fromTitle}</td> : null}
                      {shown("note") ? <td>{row.note}</td> : null}
                      {shown("dispatchDate") ? <td className="vb-date">{prettyDate(row.dispatchDate)}</td> : null}
                      {shown("actions") ? (
                        <td>
                          <select
                            className="vb-select"
                            defaultValue=""
                            onChange={(event) => {
                              void onAction(row, event.target.value);
                              event.currentTarget.value = "";
                            }}
                          >
                            <option value="" disabled>
                              Select
                            </option>
                            <option value="edit">Edit</option>
                            {row.fileName ? <option value="file">Download file</option> : null}
                            <option value="delete">Delete</option>
                          </select>
                        </td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              <strong>{page}</strong>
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
