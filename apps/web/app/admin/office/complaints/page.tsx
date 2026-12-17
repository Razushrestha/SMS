"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { PhoneInput } from "@/components/phone-input";
import { phoneDigits, phoneSaveError } from "@/lib/phone";
import { setupNames } from "@/lib/office-setup";

type Complaint = {
  id: string;
  complaintBy: string;
  complaintType: string;
  source: string;
  phone: string | null;
  complaintDate: string | null;
  actionsTaken: string | null;
  assigned: string | null;
  description: string | null;
  fileName: string | null;
};

type SortKey = "complaintBy" | "complaintType" | "source" | "phone" | "complaintDate";

const PAGE_SIZE = 10;
const FALLBACK_TYPES = ["Suggestion", "Complaint", "Inquiry"];
const FALLBACK_SOURCES = ["Phone", "Email", "In Person", "Website", "Other"];
const FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "text/plain",
];

const COLUMNS = [
  { id: "sl", label: "SL" },
  { id: "complaintBy", label: "Complaint By", sort: "complaintBy" as SortKey },
  { id: "complaintType", label: "Complaint Type", sort: "complaintType" as SortKey },
  { id: "source", label: "Source", sort: "source" as SortKey },
  { id: "phone", label: "Phone", sort: "phone" as SortKey },
  { id: "complaintDate", label: "Date", sort: "complaintDate" as SortKey },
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
  complaintBy: "",
  complaintType: "",
  source: "",
  phone: "",
  complaintDate: today(),
  actionsTaken: "",
  assigned: "",
  description: "",
  fileName: "",
  fileData: "",
};

export default function ComplaintPage() {
  const [rows, setRows] = useState<Complaint[]>([]);
  const [types, setTypes] = useState(FALLBACK_TYPES);
  const [sources, setSources] = useState(FALLBACK_SOURCES);
  const [staff, setStaff] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Complaint | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phoneHint, setPhoneHint] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("complaintDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [colsOpen, setColsOpen] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);

  async function load() {
    setRows(await api<Complaint[]>("/office/complaints"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
    setupNames("Complaint Type", FALLBACK_TYPES).then(setTypes).catch(() => undefined);
    setupNames("Source", FALLBACK_SOURCES).then(setSources).catch(() => undefined);
    api<{ id: string; name: string; status: string }[]>("/employees")
      .then((people) => setStaff(people.filter((person) => person.status !== "inactive")))
      .catch(() => undefined);
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) =>
          `${row.complaintBy} ${row.complaintType} ${row.source} ${row.phone ?? ""} ${row.assigned ?? ""}`.toLowerCase().includes(needle),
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
    const headers = ["SL", "Complaint By", "Complaint Type", "Source", "Phone", "Date"];
    const lines = filtered.map((row, index) => [
      String(index + 1),
      row.complaintBy,
      row.complaintType,
      row.source,
      row.phone ?? "",
      row.complaintDate?.slice(0, 10) ?? "",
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
    link.download = `complaints.${kind === "excel" ? "xls" : "csv"}`;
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
    const phoneError = phoneSaveError(form.phone, phoneHint);
    if (phoneError) {
      setBusy(false);
      setError(phoneError);
      setPhoneHint(phoneError);
      return;
    }
    try {
      if (editing) await api(`/office/complaints/${editing.id}`, { method: "PATCH", body: JSON.stringify(form) });
      else await api("/office/complaints", { method: "POST", body: JSON.stringify(form) });
      await load();
      setEditing(null);
      setPhoneHint("");
      setForm({ ...emptyForm, complaintDate: today() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the complaint.");
    } finally {
      setBusy(false);
    }
  }

  async function onAction(row: Complaint, action: string) {
    if (!action) return;
    setError("");
    try {
      if (action === "edit") {
        setEditing(row);
        setPhoneHint("");
        setForm({
          complaintBy: row.complaintBy,
          complaintType: row.complaintType,
          source: row.source,
          phone: phoneDigits(row.phone ?? ""),
          complaintDate: row.complaintDate?.slice(0, 10) || today(),
          actionsTaken: row.actionsTaken ?? "",
          assigned: row.assigned ?? "",
          description: row.description ?? "",
          fileName: row.fileName ?? "",
          fileData: "",
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (action === "file") {
        const file = await api<{ fileName: string | null; fileData: string }>(`/office/complaints/${row.id}/file`);
        const link = document.createElement("a");
        link.href = file.fileData;
        link.download = file.fileName || "complaint-file";
        link.click();
      }
      if (action === "delete") {
        if (!confirm(`Delete complaint from ${row.complaintBy}?`)) return;
        await api(`/office/complaints/${row.id}`, { method: "DELETE" });
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the complaint.");
    }
  }

  return (
    <section className="vb-page">
      <div className="aq-top">
        <h1>Complaint</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>Complaint</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={onSave}>
          <h2>{editing ? "Edit Complaint" : "Add Complaint"}</h2>
          <label>
            <span className="vb-label">Complaint by <i>*</i></span>
            <input className={control} value={form.complaintBy} onChange={(event) => pick("complaintBy", event.target.value)} placeholder="Complaint By *" required />
          </label>
          <label>
            <span className="vb-label">Complaint type <i>*</i></span>
            <select className={control} value={form.complaintType} onChange={(event) => pick("complaintType", event.target.value)} required>
              <option value="">Complaint Type *</option>
              {types.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Complaint source <i>*</i></span>
            <select className={control} value={form.source} onChange={(event) => pick("source", event.target.value)} required>
              <option value="">Complaint Source *</option>
              {sources.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Phone</span>
            <PhoneInput value={form.phone} hint={phoneHint} onHint={setPhoneHint} onChange={(value) => pick("phone", value)} />
          </label>
          <label>
            <span className="vb-label">Date</span>
            <input className={control} type="date" value={form.complaintDate} onChange={(event) => pick("complaintDate", event.target.value)} />
          </label>
          <label>
            <span className="vb-label">Actions taken</span>
            <input className={control} value={form.actionsTaken} onChange={(event) => pick("actionsTaken", event.target.value)} placeholder="Actions Taken" />
          </label>
          <label>
            <span className="vb-label">Assigned</span>
            <select className={control} value={form.assigned} onChange={(event) => pick("assigned", event.target.value)}>
              <option value="">Assigned</option>
              {staff.map((person) => (
                <option key={person.id} value={person.name}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Description</span>
            <textarea className={`${control} vb-textarea`} value={form.description} onChange={(event) => pick("description", event.target.value)} placeholder="Description" rows={4} />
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
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Complaint"}
          </button>
        </form>

        <div className="vb-list aq-card">
          <div className="vb-list-head">
            <h2>Complaint List</h2>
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
                    {COLUMNS.filter((column) => column.id !== "sl" && column.id !== "actions").map((column) => (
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
                          <>
                            {column.label}
                            {column.id !== "actions" ? <i className="fa-solid fa-sort" /> : null}
                          </>
                        )}
                      </th>
                    ) : null,
                  )}
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNS.filter((column) => shown(column.id)).length}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr key={row.id}>
                      {shown("sl") ? <td>{(page - 1) * PAGE_SIZE + index + 1}</td> : null}
                      {shown("complaintBy") ? <td>{row.complaintBy}</td> : null}
                      {shown("complaintType") ? <td>{row.complaintType}</td> : null}
                      {shown("source") ? <td>{row.source}</td> : null}
                      {shown("phone") ? <td>{row.phone || "—"}</td> : null}
                      {shown("complaintDate") ? <td className="vb-date">{prettyDate(row.complaintDate)}</td> : null}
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
