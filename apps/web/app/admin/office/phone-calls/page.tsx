"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { PhoneInput } from "@/components/phone-input";
import { phoneDigits, phoneSaveErrorRequired } from "@/lib/phone";
import { nameSaveError } from "@/lib/person-name";
import { today } from "@/lib/dates";

type Call = {
  id: string;
  name: string | null;
  phone: string;
  callDate: string | null;
  followUpDate: string | null;
  duration: string | null;
  description: string | null;
  callType: "Incoming" | "Outgoing";
};

type SortKey = "name" | "phone" | "callDate" | "followUpDate" | "duration" | "description" | "callType";

const PAGE_SIZE = 10;
const COLUMNS = [
  { id: "name", label: "Name", sort: "name" as SortKey },
  { id: "phone", label: "Phone", sort: "phone" as SortKey },
  { id: "callDate", label: "Date", sort: "callDate" as SortKey },
  { id: "followUpDate", label: "Follow Up Date", sort: "followUpDate" as SortKey },
  { id: "duration", label: "Call Duration", sort: "duration" as SortKey },
  { id: "description", label: "Description", sort: "description" as SortKey },
  { id: "callType", label: "Call Type", sort: "callType" as SortKey },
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
  name: "",
  phone: "",
  callDate: today(),
  followUpDate: today(),
  duration: "",
  description: "",
  callType: "Incoming" as "Incoming" | "Outgoing",
};

export default function PhoneCallLogPage() {
  const [rows, setRows] = useState<Call[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Call | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phoneHint, setPhoneHint] = useState("");
  const [nameHint, setNameHint] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("callDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [colsOpen, setColsOpen] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);

  async function load() {
    setRows(await api<Call[]>("/office/phone-calls"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) =>
          `${row.name ?? ""} ${row.phone} ${row.callType} ${row.description ?? ""}`.toLowerCase().includes(needle),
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

  function pick<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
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
    const headers = ["Name", "Phone", "Date", "Follow Up Date", "Call Duration", "Description", "Call Type"];
    const lines = filtered.map((row) => [
      row.name ?? "",
      row.phone,
      row.callDate?.slice(0, 10) ?? "",
      row.followUpDate?.slice(0, 10) ?? "",
      row.duration ?? "",
      row.description ?? "",
      row.callType,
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
    link.download = `phone-call-log.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const nameError = nameHint || nameSaveError(form.name);
    if (nameError) {
      setBusy(false);
      setError(nameError);
      setNameHint(nameError);
      return;
    }
    const phoneError = phoneSaveErrorRequired(form.phone, phoneHint);
    if (phoneError) {
      setBusy(false);
      setError(phoneError);
      setPhoneHint(phoneError);
      return;
    }
    try {
      if (editing) await api(`/office/phone-calls/${editing.id}`, { method: "PATCH", body: JSON.stringify(form) });
      else await api("/office/phone-calls", { method: "POST", body: JSON.stringify(form) });
      await load();
      setEditing(null);
      setPhoneHint("");
      setNameHint("");
      setForm({ ...emptyForm, callDate: today(), followUpDate: today() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the phone call.");
    } finally {
      setBusy(false);
    }
  }

  async function onAction(row: Call, action: string) {
    if (!action) return;
    setError("");
    try {
      if (action === "edit") {
        setEditing(row);
        setPhoneHint("");
        setNameHint(nameSaveError(row.name ?? ""));
        setForm({
          name: row.name ?? "",
          phone: phoneDigits(row.phone),
          callDate: row.callDate?.slice(0, 10) || today(),
          followUpDate: row.followUpDate?.slice(0, 10) || today(),
          duration: row.duration ?? "",
          description: row.description ?? "",
          callType: row.callType,
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (action === "delete") {
        if (!confirm(`Delete phone call ${row.phone}?`)) return;
        await api(`/office/phone-calls/${row.id}`, { method: "DELETE" });
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the phone call.");
    }
  }

  return (
    <section className="vb-page">
      <div className="aq-top">
        <h1>Phone Call Log</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>Phone Call Log</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" noValidate onSubmit={onSave}>
          <h2>{editing ? "Edit Phone Call" : "Add Phone Call"}</h2>
          <label>
            <span className="vb-label">Name</span>
            <input
              className={control}
              value={form.name}
              maxLength={80}
              autoComplete="name"
              placeholder="Caller name"
              title="Letters, spaces, hyphens, and apostrophes only"
              aria-invalid={nameHint ? true : undefined}
              onChange={(event) => {
                const value = event.target.value;
                setNameHint(nameSaveError(value));
                pick("name", value);
              }}
            />
            {nameHint ? <span className="aq-field-warn">{nameHint}</span> : null}
          </label>
          <label>
            <span className="vb-label">Phone <i>*</i></span>
            <PhoneInput required value={form.phone} hint={phoneHint} onHint={setPhoneHint} onChange={(value) => pick("phone", value)} />
          </label>
          <label>
            <span className="vb-label">Date</span>
            <input className={control} type="date" value={form.callDate} onChange={(event) => pick("callDate", event.target.value)} />
          </label>
          <label>
            <span className="vb-label">Follow up date</span>
            <input className={control} type="date" value={form.followUpDate} onChange={(event) => pick("followUpDate", event.target.value)} />
          </label>
          <label>
            <span className="vb-label">Call duration</span>
            <input className={control} value={form.duration} onChange={(event) => pick("duration", event.target.value)} />
          </label>
          <label>
            <span className="vb-label">Description</span>
            <textarea className={`${control} vb-textarea`} value={form.description} onChange={(event) => pick("description", event.target.value)} rows={4} />
          </label>
          <label>
            <span className="vb-label">Type</span>
            <span className="vb-radios">
              <span>
                <input type="radio" name="callType" checked={form.callType === "Incoming"} onChange={() => pick("callType", "Incoming")} />
                Incoming
              </span>
              <span>
                <input type="radio" name="callType" checked={form.callType === "Outgoing"} onChange={() => pick("callType", "Outgoing")} />
                Outgoing
              </span>
            </span>
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Phone Call"}
          </button>
        </form>

        <div className="vb-list aq-card">
          <div className="vb-list-head">
            <h2>Phone Call List</h2>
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
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNS.filter((column) => shown(column.id)).length}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr key={row.id}>
                      {shown("name") ? <td>{row.name || "—"}</td> : null}
                      {shown("phone") ? <td>{row.phone}</td> : null}
                      {shown("callDate") ? <td className="vb-date">{prettyDate(row.callDate)}</td> : null}
                      {shown("followUpDate") ? <td className="vb-date">{prettyDate(row.followUpDate)}</td> : null}
                      {shown("duration") ? <td>{row.duration || "—"}</td> : null}
                      {shown("description") ? <td>{row.description || "—"}</td> : null}
                      {shown("callType") ? <td>{row.callType}</td> : null}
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
