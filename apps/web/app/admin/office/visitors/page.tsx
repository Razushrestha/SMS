"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { PhoneInput } from "@/components/phone-input";
import { api } from "@/lib/api";
import { setupNames } from "@/lib/office-setup";
import { today } from "@/lib/dates";
import { phoneDigits, phoneSaveError } from "@/lib/phone";
import { VISITOR_ID_HELP, VISITOR_ID_WARN, visitorIdHasInvalid, visitorIdIsValid, visitorIdSaveError, visitorIdValue } from "@/lib/visitor-id";

type Visitor = {
  id: string;
  purpose: string;
  name: string;
  phone: string | null;
  idNumber: string;
  personCount: number;
  visitDate: string;
  inTime: string;
  outTime: string;
  fileName: string | null;
  createdByName: string | null;
};

type SortKey = "name" | "personCount" | "phone" | "purpose" | "visitDate" | "inTime" | "outTime" | "createdByName";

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
  { id: "sl", label: "SL" },
  { id: "name", label: "Name", sort: "name" as SortKey },
  { id: "personCount", label: "No Of Person", sort: "personCount" as SortKey },
  { id: "phone", label: "Phone", sort: "phone" as SortKey },
  { id: "purpose", label: "Purpose", sort: "purpose" as SortKey },
  { id: "visitDate", label: "Date", sort: "visitDate" as SortKey },
  { id: "inTime", label: "In Time", sort: "inTime" as SortKey },
  { id: "outTime", label: "Out Time", sort: "outTime" as SortKey },
  { id: "createdByName", label: "Created By", sort: "createdByName" as SortKey },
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

function prettyTime(value: string) {
  const [hRaw, mRaw] = value.split(":");
  const hour = Number(hRaw);
  const minute = Number(mRaw);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return value;
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 || 12;
  return `${h12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

const emptyForm = {
  purpose: "",
  name: "",
  phone: "",
  idNumber: "",
  personCount: "",
  visitDate: today(),
  inTime: "",
  outTime: "",
  fileName: "",
  fileData: "",
};

export default function VisitorBookPage() {
  const [rows, setRows] = useState<Visitor[]>([]);
  const [purposes, setPurposes] = useState<string[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Visitor | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phoneHint, setPhoneHint] = useState("");
  const [idHint, setIdHint] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("visitDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [colsOpen, setColsOpen] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);

  async function load() {
    setRows(await api<Visitor[]>("/office/visitors"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
    setupNames("Purpose").then(setPurposes).catch(() => undefined);
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) =>
          `${row.name} ${row.phone ?? ""} ${row.purpose} ${row.idNumber} ${row.createdByName ?? ""}`.toLowerCase().includes(needle),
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

  function pickId(value: string) {
    const next = visitorIdValue(value);
    setIdHint(visitorIdHasInvalid(value) || (next && !visitorIdIsValid(next)) ? VISITOR_ID_WARN : "");
    setForm((current) => ({ ...current, idNumber: next }));
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function exportRows(kind: "copy" | "csv" | "excel") {
    const headers = ["SL", "Name", "No Of Person", "Phone", "Purpose", "Date", "In Time", "Out Time", "Created By"];
    const lines = filtered.map((row, index) => [
      String(index + 1),
      row.name,
      String(row.personCount),
      row.phone ?? "",
      row.purpose,
      row.visitDate.slice(0, 10),
      prettyTime(row.inTime),
      prettyTime(row.outTime),
      row.createdByName ?? "",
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
    link.download = `visitor-book.${kind === "excel" ? "xls" : "csv"}`;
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
    const idError = visitorIdSaveError(form.idNumber, idHint);
    if (idError) {
      setBusy(false);
      setError(idError);
      setIdHint(idError);
      return;
    }
    try {
      const body = { ...form, personCount: Number(form.personCount) };
      if (editing) await api(`/office/visitors/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/office/visitors", { method: "POST", body: JSON.stringify(body) });
      await load();
      setEditing(null);
      setPhoneHint("");
      setIdHint("");
      setForm({ ...emptyForm, visitDate: today() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the visitor.");
    } finally {
      setBusy(false);
    }
  }

  async function onAction(row: Visitor, action: string) {
    if (!action) return;
    setError("");
    try {
      if (action === "edit") {
        setEditing(row);
        setPhoneHint("");
        const idNumber = visitorIdValue(row.idNumber);
        setIdHint(idNumber && !visitorIdIsValid(idNumber) ? VISITOR_ID_WARN : "");
        setForm({
          purpose: row.purpose,
          name: row.name,
          phone: phoneDigits(row.phone ?? ""),
          idNumber,
          personCount: String(row.personCount),
          visitDate: row.visitDate.slice(0, 10),
          inTime: row.inTime,
          outTime: row.outTime,
          fileName: row.fileName ?? "",
          fileData: "",
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (action === "file") {
        const file = await api<{ fileName: string | null; fileData: string }>(`/office/visitors/${row.id}/file`);
        const link = document.createElement("a");
        link.href = file.fileData;
        link.download = file.fileName || "visitor-file";
        link.click();
      }
      if (action === "delete") {
        if (!confirm(`Delete visitor ${row.name}?`)) return;
        await api(`/office/visitors/${row.id}`, { method: "DELETE" });
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the visitor.");
    }
  }

  return (
    <section className="vb-page">
      <div className="aq-top">
        <h1>Visitor Book</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>Visitor Book</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={onSave}>
          <h2>{editing ? "Edit Visitor" : "Add Visitor"}</h2>
          <label>
            <span className="vb-label">Purpose <i>*</i></span>
            {purposes.length ? (
              <select className={control} value={form.purpose} onChange={(event) => pick("purpose", event.target.value)} required>
                <option value="">Purpose</option>
                {purposes.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            ) : (
              <input className={control} value={form.purpose} onChange={(event) => pick("purpose", event.target.value)} placeholder="Purpose" required />
            )}
          </label>
          <label>
            <span className="vb-label">Name <i>*</i></span>
            <input className={control} value={form.name} onChange={(event) => pick("name", event.target.value)} placeholder="Name" required />
          </label>
          <label>
            <span className="vb-label">Phone</span>
            <PhoneInput value={form.phone} hint={phoneHint} onHint={setPhoneHint} onChange={(value) => pick("phone", value)} />
          </label>
          <label>
            <span className="vb-label">ID <i>*</i></span>
            <input
              className={control}
              value={form.idNumber}
              onChange={(event) => pickId(event.target.value)}
              placeholder="12-01-75-12345"
              maxLength={20}
              autoComplete="off"
              spellCheck={false}
              title={VISITOR_ID_HELP}
              aria-invalid={idHint ? true : undefined}
              required
            />
            {idHint ? <span className="aq-field-warn">{idHint}</span> : <span className="vb-field-hint">{VISITOR_ID_HELP}</span>}
          </label>
          <label>
            <span className="vb-label">No of person <i>*</i></span>
            <input className={control} type="number" min={1} value={form.personCount} onChange={(event) => pick("personCount", event.target.value)} placeholder="No Of Person" required />
          </label>
          <label>
            <span className="vb-label">Date <i>*</i></span>
            <input className={control} type="date" value={form.visitDate} onChange={(event) => pick("visitDate", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">In time <i>*</i></span>
            <input className={control} type="time" value={form.inTime} onChange={(event) => pick("inTime", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Out time <i>*</i></span>
            <input className={control} type="time" value={form.outTime} onChange={(event) => pick("outTime", event.target.value)} required />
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
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
          </button>
        </form>

        <div className="vb-list aq-card">
          <div className="vb-list-head">
            <h2>Visitor List</h2>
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
                    <td colSpan={COLUMNS.filter((column) => shown(column.id)).length}>No visitors yet.</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr key={row.id}>
                      {shown("sl") ? <td>{(page - 1) * PAGE_SIZE + index + 1}</td> : null}
                      {shown("name") ? <td>{row.name}</td> : null}
                      {shown("personCount") ? <td>{row.personCount}</td> : null}
                      {shown("phone") ? <td>{row.phone || "—"}</td> : null}
                      {shown("purpose") ? <td>{row.purpose}</td> : null}
                      {shown("visitDate") ? <td className="vb-date">{prettyDate(row.visitDate)}</td> : null}
                      {shown("inTime") ? <td>{prettyTime(row.inTime)}</td> : null}
                      {shown("outTime") ? <td>{prettyTime(row.outTime)}</td> : null}
                      {shown("createdByName") ? <td>{row.createdByName || "—"}</td> : null}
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
