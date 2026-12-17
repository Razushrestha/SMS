"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { PhoneInput } from "@/components/phone-input";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { setupNames } from "@/lib/office-setup";
import { phoneDigits, phoneSaveError } from "@/lib/phone";

type ClassRow = { id: string; name: string };
type Employee = { id: string; name: string; status: string };
type QueryRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  description: string | null;
  queryDate: string;
  nextFollowUpDate: string;
  lastFollowUpDate: string | null;
  assignedEmployeeId: string | null;
  assignedName: string | null;
  reference: string;
  source: string;
  classId: string | null;
  className: string | null;
  childCount: number;
  status: string;
};

const SOURCES = ["Walk-in", "Phone", "Website", "Advertisement", "Reference", "Other"];
const REFERENCES = ["Friend", "Family", "Newspaper", "Social media", "Other"];
const STATUSES = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "admitted", label: "Admitted" },
  { value: "closed", label: "Closed" },
];
const PAGE_SIZE = 10;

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
  return `${ordinal(day)} ${months[month - 1]}, ${year}`;
}

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
  description: "",
  queryDate: today(),
  nextFollowUpDate: today(),
  assignedEmployeeId: "",
  reference: "",
  source: "",
  classId: "",
  childCount: "1",
  status: "open",
};

export default function AdmissionQueryPage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [staff, setStaff] = useState<Employee[]>([]);
  const [sources, setSources] = useState(SOURCES);
  const [references, setReferences] = useState(REFERENCES);
  const [rows, setRows] = useState<QueryRow[]>([]);
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("");
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<QueryRow | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [phoneHint, setPhoneHint] = useState("");

  async function load(next = { from, to, source, status }) {
    const params = new URLSearchParams();
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (next.source) params.set("source", next.source);
    if (next.status) params.set("status", next.status);
    const query = params.toString();
    setRows(await api<QueryRow[]>(`/office/admission-queries${query ? `?${query}` : ""}`));
  }

  useEffect(() => {
    Promise.all([
      api<ClassRow[]>("/classes"),
      api<Employee[]>("/employees"),
      setupNames("Source", SOURCES),
      setupNames("Reference", REFERENCES),
      load(),
    ]).then(([rooms, people, sourceNames, referenceNames]) => {
      setClasses(rooms);
      setStaff(people.filter((person) => person.status !== "inactive"));
      setSources(sourceNames);
      setReferences(referenceNames);
    }).catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => `${row.name} ${row.phone ?? ""} ${row.source}`.toLowerCase().includes(needle));
  }, [rows, quick]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function pick<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function openAdd() {
    setEditing(null);
    setForm({ ...emptyForm, queryDate: today(), nextFollowUpDate: today(), assignedEmployeeId: staff[0]?.id ?? "", classId: classes[0]?.id ?? "" });
    setError("");
    setPhoneHint("");
    setOpen(true);
  }

  function openEdit(row: QueryRow) {
    setEditing(row);
    setForm({
      name: row.name,
      phone: phoneDigits(row.phone ?? ""),
      email: row.email ?? "",
      address: row.address ?? "",
      description: row.description ?? "",
      queryDate: row.queryDate.slice(0, 10),
      nextFollowUpDate: row.nextFollowUpDate.slice(0, 10),
      assignedEmployeeId: row.assignedEmployeeId ?? "",
      reference: row.reference,
      source: row.source,
      classId: row.classId ?? "",
      childCount: String(row.childCount ?? 1),
      status: row.status,
    });
    setError("");
    setPhoneHint("");
    setOpen(true);
  }

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPage(1);
    try {
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not search.");
    }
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
      const body = {
        ...form,
        childCount: Number(form.childCount),
      };
      if (editing) await api(`/office/admission-queries/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/office/admission-queries", { method: "POST", body: JSON.stringify(body) });
      await load();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the query.");
    } finally {
      setBusy(false);
    }
  }

  async function onAction(row: QueryRow, action: string) {
    if (!action) return;
    setError("");
    try {
      if (action === "edit") openEdit(row);
      if (action === "delete") {
        if (!confirm(`Delete the query for ${row.name}?`)) return;
        await api(`/office/admission-queries/${row.id}`, { method: "DELETE" });
        await load();
      }
      if (action === "follow") {
        const next = window.prompt("Next follow up date (YYYY-MM-DD)", row.nextFollowUpDate.slice(0, 10));
        if (!next) return;
        await api(`/office/admission-queries/${row.id}/follow-up`, { method: "POST", body: JSON.stringify({ nextFollowUpDate: next }) });
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the query.");
    }
  }

  return (
    <section className="aq-page">
      <div className="aq-top">
        <h1>Admission Query</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>Admission Query</strong>
        </nav>
      </div>

      {error && !open ? <p className="esk-login-error">{error}</p> : null}

      <form className="aq-card" onSubmit={onSearch}>
        <div className="aq-card-head">
          <h2>Select Criteria</h2>
          <button className="aq-add" type="button" onClick={openAdd}>
            <i className="fa-light fa-plus" /> Add
          </button>
        </div>
        <div className="aq-filters">
          <label>
            Date from *
            <input className={control} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label>
            Date to *
            <input className={control} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <label>
            Source *
            <select className={control} value={source} onChange={(event) => setSource(event.target.value)}>
              <option value="">Select Source *</option>
              {sources.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Status *
            <select className={control} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Select status *</option>
              {STATUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="aq-search-row">
          <button className="esk-btn-primary" type="submit">
            <i className="fa-light fa-magnifying-glass" /> Search
          </button>
        </div>
      </form>

      <div className="aq-card">
        <div className="aq-list-head">
          <h2>Query List</h2>
          <label className="aq-quick">
            <i className="fa-light fa-magnifying-glass" />
            <input value={quick} onChange={(event) => { setQuick(event.target.value); setPage(1); }} placeholder="Quick search" />
          </label>
        </div>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table">
            <thead>
              <tr>
                <th>SL</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Source</th>
                <th>Query Date</th>
                <th>Last Follow Up Date</th>
                <th>Next Follow Up Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8}>No admission queries match those filters.</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr key={row.id}>
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td>{row.name}</td>
                    <td>{row.phone || "—"}</td>
                    <td>{row.source}</td>
                    <td>{prettyDate(row.queryDate)}</td>
                    <td>{prettyDate(row.lastFollowUpDate)}</td>
                    <td>{prettyDate(row.nextFollowUpDate)}</td>
                    <td>
                      <select className="aq-select" defaultValue="" onChange={(event) => { void onAction(row, event.target.value); event.currentTarget.value = ""; }}>
                        <option value="" disabled>
                          Select
                        </option>
                        <option value="edit">Edit</option>
                        <option value="follow">Follow up</option>
                        <option value="delete">Delete</option>
                      </select>
                    </td>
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

      {open ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="aq-modal-title">
          <form className="aq-modal" onSubmit={onSave}>
            <header>
              <h2 id="aq-modal-title">{editing ? "Edit Admission Query" : "Admission Query"}</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {error ? <p className="esk-login-error">{error}</p> : null}
              <div className="aq-grid-3">
                <label>
                  Name *
                  <input className={control} value={form.name} onChange={(event) => pick("name", event.target.value)} required />
                </label>
                <label>
                  Phone
                  <PhoneInput value={form.phone} hint={phoneHint} onHint={setPhoneHint} onChange={(value) => pick("phone", value)} />
                </label>
                <label>
                  Email
                  <input className={control} type="email" value={form.email} onChange={(event) => pick("email", event.target.value)} />
                </label>
              </div>
              <div className="aq-grid-2">
                <label>
                  Address
                  <textarea className={control} rows={3} value={form.address} onChange={(event) => pick("address", event.target.value)} />
                </label>
                <label>
                  Description
                  <textarea className={control} rows={3} value={form.description} onChange={(event) => pick("description", event.target.value)} />
                </label>
              </div>
              <div className="aq-grid-3">
                <label>
                  Date from *
                  <input className={control} type="date" value={form.queryDate} onChange={(event) => pick("queryDate", event.target.value)} required />
                </label>
                <label>
                  Next follow up date *
                  <input className={control} type="date" value={form.nextFollowUpDate} onChange={(event) => pick("nextFollowUpDate", event.target.value)} required />
                </label>
                <label>
                  Assigned *
                  <select className={control} value={form.assignedEmployeeId} onChange={(event) => pick("assignedEmployeeId", event.target.value)} required>
                    <option value="">Assigned *</option>
                    {staff.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="aq-grid-4">
                <label>
                  Reference *
                  <select className={control} value={form.reference} onChange={(event) => pick("reference", event.target.value)} required>
                    <option value="">Reference *</option>
                    {references.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Source *
                  <select className={control} value={form.source} onChange={(event) => pick("source", event.target.value)} required>
                    <option value="">Source *</option>
                    {sources.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Class *
                  <select className={control} value={form.classId} onChange={(event) => pick("classId", event.target.value)} required>
                    <option value="">Class *</option>
                    {classes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Number of child *
                  <input className={control} type="number" min={1} max={20} value={form.childCount} onChange={(event) => pick("childCount", event.target.value)} required />
                </label>
                <label>
                  Status *
                  <select className={control} value={form.status} onChange={(event) => pick("status", event.target.value)} required>
                    {STATUSES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={() => setOpen(false)}>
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
