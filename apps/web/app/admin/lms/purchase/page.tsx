"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { materialPrettyDate } from "@/lib/study-materials";

type Student = { id: string; name: string; classId: string; sectionId: string | null; status?: string };
type Purchase = {
  id: string;
  studentId: string;
  studentName: string;
  classId: string | null;
  sectionId: string | null;
  paymentDate: string;
  amount: string;
  note: string | null;
  fileName: string | null;
  fileData: string | null;
  status: string;
};

const emptyForm = {
  classId: "",
  sectionId: "",
  studentId: "",
  paymentDate: new Date().toISOString().slice(0, 10),
  amount: "0",
  note: "",
  fileName: "",
  fileData: "",
  status: "paid",
};

function money(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return amount.toLocaleString("en-US", { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

function labelStatus(value: string) {
  if (value === "pending") return "Pending";
  if (value === "cancelled") return "Cancelled";
  return "Paid";
}

export default function PurchaseLogPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [rows, setRows] = useState<Purchase[]>([]);
  const [criteria, setCriteria] = useState({
    classId: "",
    sectionId: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    status: "",
  });
  const [applied, setApplied] = useState<typeof criteria | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Purchase | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const criteriaSections = criteria.classId ? sectionsForClass(classes, criteria.classId, sections) : [];
  const formSections = form.classId ? sectionsForClass(classes, form.classId, sections) : [];
  const formStudents = students.filter((row) => {
    if (row.status === "inactive") return false;
    if (form.classId && row.classId !== form.classId) return false;
    if (form.sectionId && row.sectionId !== form.sectionId) return false;
    return true;
  });

  async function load() {
    const [classRows, sectionRows, studentRows, purchaseRows] = await Promise.all([
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<Student[]>("/students"),
      api<Purchase[]>("/learning/purchases"),
    ]);
    setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
    setSections(sectionRows);
    setStudents(studentRows);
    setRows(purchaseRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const visible = useMemo(() => {
    if (!applied) return [];
    return rows.filter((row) => {
      if (applied.classId && row.classId !== applied.classId) return false;
      if (applied.sectionId && row.sectionId !== applied.sectionId) return false;
      if (applied.paymentDate && row.paymentDate.slice(0, 10) !== applied.paymentDate) return false;
      if (applied.status && row.status !== applied.status) return false;
      return true;
    });
  }, [rows, applied]);

  function pickForm<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") {
        next.sectionId = "";
        next.studentId = "";
      }
      if (key === "sectionId") next.studentId = "";
      return next;
    });
  }

  function openAdd() {
    setEditing(null);
    setForm({
      ...emptyForm,
      classId: criteria.classId,
      sectionId: criteria.sectionId,
      paymentDate: criteria.paymentDate || new Date().toISOString().slice(0, 10),
    });
    setError("");
    setMenuId(null);
    setOpen(true);
  }

  function editItem(row: Purchase) {
    setEditing(row);
    setForm({
      classId: row.classId ?? "",
      sectionId: row.sectionId ?? "",
      studentId: row.studentId,
      paymentDate: row.paymentDate.slice(0, 10),
      amount: String(Number(row.amount) || 0),
      note: row.note ?? "",
      fileName: row.fileName ?? "",
      fileData: row.fileData ?? "",
      status: row.status,
    });
    setError("");
    setMenuId(null);
    setOpen(true);
  }

  async function onFile(file?: File) {
    if (!file) return;
    if (!/\.(jpe?g|png|webp|pdf)$/i.test(file.name)) {
      setError("File must be jpg, jpeg, png, webp, or pdf.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("File must be 2 MB or smaller.");
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    setForm((current) => ({ ...current, fileName: file.name, fileData: `data:${file.type || "application/pdf"};base64,${btoa(binary)}` }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.studentId) {
      setError("Student is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        classId: form.classId,
        sectionId: form.sectionId,
        studentId: form.studentId,
        paymentDate: form.paymentDate,
        amount: form.amount,
        note: form.note,
        fileName: form.fileName,
        fileData: form.fileData,
        status: form.status,
      });
      if (editing) await api(`/learning/purchases/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/purchases", { method: "POST", body });
      await load();
      setOpen(false);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the purchase.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(row: Purchase) {
    if (!confirm(`Delete purchase for ${row.studentName}?`)) return;
    setError("");
    try {
      await api(`/learning/purchases/${row.id}`, { method: "DELETE" });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the purchase.");
    }
  }

  function downloadFile(row: Purchase) {
    if (!row.fileData) return;
    const link = document.createElement("a");
    link.href = row.fileData;
    link.download = row.fileName || "receipt";
    link.click();
  }

  return (
    <section className="vb-page sec-page uc-page ls-page clist-page pl-page">
      <div className="aq-top print:hidden">
        <h1>Purchase Log</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Purchase Log</strong>
        </nav>
      </div>
      {error && !open ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <form
        className="aq-card gc-card os-card clist-criteria print:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          if (!criteria.classId) {
            setError("Class is required.");
            return;
          }
          setError("");
          setApplied({ ...criteria });
        }}
      >
        <div className="clist-criteria-head">
          <h2>Select Criteria</h2>
          <button className="clist-add" type="button" onClick={openAdd}>
            <i className="fa-solid fa-plus" /> Add
          </button>
        </div>
        <div className="gc-grid">
          <label>
            <span className="vb-label">
              Select Class <i>*</i>
            </span>
            <select className={control} value={criteria.classId} onChange={(event) => setCriteria((current) => ({ ...current, classId: event.target.value, sectionId: "" }))} required>
              <option value="">Select Class *</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Section</span>
            <select className={control} value={criteria.sectionId} onChange={(event) => setCriteria((current) => ({ ...current, sectionId: event.target.value }))}>
              <option value="">Select Section</option>
              {criteriaSections.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Payment Date</span>
            <input className={control} type="date" value={criteria.paymentDate} onChange={(event) => setCriteria((current) => ({ ...current, paymentDate: event.target.value }))} />
          </label>
          <label>
            <span className="vb-label">Status</span>
            <select className={control} value={criteria.status} onChange={(event) => setCriteria((current) => ({ ...current, status: event.target.value }))}>
              <option value="">Status</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
        </div>
        <button className="esk-btn-primary gc-search" type="submit">
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>

      <div className="vb-list aq-card sec-list sm-list clist-list">
        <div className="sm-list-head print:hidden">
          <h2>Purchase Log</h2>
        </div>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table pl-table">
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Note</th>
                <th>File</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={7} className="pl-empty">
                    No Data Available
                  </td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.studentName}</td>
                    <td>{materialPrettyDate(row.paymentDate)}</td>
                    <td>{money(row.amount)}</td>
                    <td>{row.note || "-"}</td>
                    <td>
                      {row.fileData ? (
                        <button className="pl-file" type="button" onClick={() => downloadFile(row)}>
                          {row.fileName || "File"}
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <span className={`el-status is-${row.status === "paid" ? "approved" : row.status}`}>{labelStatus(row.status)}</span>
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
                            {row.fileData ? (
                              <button type="button" onClick={() => downloadFile(row)}>
                                Download
                              </button>
                            ) : null}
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
        </div>
      </div>

      {open ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="purchase-modal-title">
          <form className="aq-modal sc-modal" onSubmit={(event) => void onSave(event)}>
            <header>
              <h2 id="purchase-modal-title">{editing ? "Edit Purchase" : "Add Purchase"}</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {error ? <p className="esk-login-error">{error}</p> : null}
              <div className="aq-grid-2">
                <label>
                  <span className="vb-label">Select Class</span>
                  <select className={control} value={form.classId} onChange={(event) => pickForm("classId", event.target.value)}>
                    <option value="">Select Class</option>
                    {classes.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">Select Section</span>
                  <select className={control} value={form.sectionId} onChange={(event) => pickForm("sectionId", event.target.value)}>
                    <option value="">Select Section</option>
                    {formSections.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">
                    Student <i>*</i>
                  </span>
                  <select className={control} value={form.studentId} onChange={(event) => pickForm("studentId", event.target.value)} required>
                    <option value="">Select Student</option>
                    {formStudents.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">Payment Date</span>
                  <input className={control} type="date" value={form.paymentDate} onChange={(event) => pickForm("paymentDate", event.target.value)} />
                </label>
                <label>
                  <span className="vb-label">Amount</span>
                  <input className={control} value={form.amount} onChange={(event) => pickForm("amount", event.target.value)} />
                </label>
                <label>
                  <span className="vb-label">Status</span>
                  <select className={control} value={form.status} onChange={(event) => pickForm("status", event.target.value)}>
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
              </div>
              <label>
                <span className="vb-label">Note</span>
                <textarea className={`${control} vb-textarea`} rows={3} value={form.note} onChange={(event) => pickForm("note", event.target.value)} />
              </label>
              <div>
                <span className="vb-label">File</span>
                <div className="vb-file">
                  <span>{form.fileName || "No file"}</span>
                  <label className="vb-browse">
                    Browse
                    <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => void onFile(event.target.files?.[0])} />
                  </label>
                </div>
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
