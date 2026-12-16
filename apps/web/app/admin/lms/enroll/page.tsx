"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { emptyLmsSettings, type LmsSettings } from "@/lib/lms-settings";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Staff = { id: string; name: string; status?: string };
type Student = { id: string; name: string; classId: string; sectionId: string | null; status?: string };
type Course = { id: string; title: string; instructorId: string | null; price: string; isFree?: boolean };
type Enroll = {
  id: string;
  courseId: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  instructorId: string | null;
  instructorName: string | null;
  classId: string | null;
  className: string | null;
  sectionId: string | null;
  sectionName: string | null;
  paidAmount: string;
  details: string | null;
  paymentMethod: string;
  purchaseDate: string;
  isFree: boolean;
  status: string;
};

type SortKey = "course" | "student" | "paid" | "instructor" | "details" | "payment" | "date" | "free" | "status";

const PAGE_SIZE = 10;
const emptyForm = {
  classId: "",
  sectionId: "",
  courseId: "",
  instructorId: "",
  studentId: "",
  paidAmount: "0",
  details: "",
  paymentMethod: "cash",
  purchaseDate: new Date().toISOString().slice(0, 10),
  isFree: false,
  status: "approved",
};

function money(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

function labelMethod(value: string) {
  if (value === "bank") return "Bank";
  if (value === "online") return "Online";
  if (value === "cheque") return "Cheque";
  return "Cash";
}

function labelStatus(value: string) {
  if (value === "pending") return "Pending";
  if (value === "cancelled") return "Cancelled";
  return "Approved";
}

export default function EnrollHistoryPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [rows, setRows] = useState<Enroll[]>([]);
  const [criteria, setCriteria] = useState({ classId: "", sectionId: "", courseId: "", instructorId: "" });
  const [applied, setApplied] = useState(criteria);
  const [form, setForm] = useState(emptyForm);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Enroll | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [settings, setSettings] = useState<LmsSettings>(emptyLmsSettings);

  const criteriaSections = criteria.classId ? sectionsForClass(classes, criteria.classId, sections) : [];
  const formSections = form.classId ? sectionsForClass(classes, form.classId, sections) : [];
  const formStudents = students.filter((row) => {
    if (row.status === "inactive") return false;
    if (form.classId && row.classId !== form.classId) return false;
    if (form.sectionId && row.sectionId !== form.sectionId) return false;
    return true;
  });

  async function load() {
    const [classRows, sectionRows, courseRows, employeeRows, studentRows, enrollRows, lms] = await Promise.all([
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<Course[]>("/learning/courses"),
      api<Staff[]>("/employees"),
      api<Student[]>("/students"),
      api<Enroll[]>("/learning/enrolls"),
      api<LmsSettings>("/learning/lms-settings"),
    ]);
    setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
    setSections(sectionRows);
    setCourses(courseRows);
    setStaff(employeeRows.filter((row) => row.status !== "inactive"));
    setStudents(studentRows);
    setRows(enrollRows);
    setSettings(lms);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (applied.classId && row.classId !== applied.classId) return false;
        if (applied.sectionId && row.sectionId !== applied.sectionId) return false;
        if (applied.courseId && row.courseId !== applied.courseId) return false;
        if (applied.instructorId && row.instructorId !== applied.instructorId) return false;
        if (!needle) return true;
        return `${row.courseTitle} ${row.studentName} ${row.instructorName ?? ""} ${row.details ?? ""} ${row.paymentMethod} ${row.status}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (sortKey === "course") return a.courseTitle.localeCompare(b.courseTitle) * dir;
        if (sortKey === "student") return a.studentName.localeCompare(b.studentName) * dir;
        if (sortKey === "paid") return (Number(a.paidAmount) - Number(b.paidAmount)) * dir;
        if (sortKey === "instructor") return (a.instructorName ?? "").localeCompare(b.instructorName ?? "") * dir;
        if (sortKey === "details") return (a.details ?? "").localeCompare(b.details ?? "") * dir;
        if (sortKey === "payment") return a.paymentMethod.localeCompare(b.paymentMethod) * dir;
        if (sortKey === "free") return (Number(a.isFree) - Number(b.isFree)) * dir;
        if (sortKey === "status") return a.status.localeCompare(b.status) * dir;
        return a.purchaseDate.localeCompare(b.purchaseDate) * dir;
      });
  }, [rows, applied, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function pickForm<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") {
        next.sectionId = "";
        next.studentId = "";
      }
      if (key === "sectionId") next.studentId = "";
      if (key === "courseId") {
        const course = courses.find((row) => row.id === value);
        if (course) {
          next.instructorId = course.instructorId ?? "";
          next.isFree = Boolean(course.isFree);
          next.paidAmount = course.isFree ? "0" : String(Number(course.price) || 0);
        }
      }
      if (key === "isFree" && value === true) next.paidAmount = "0";
      return next;
    });
  }

  function openAdd() {
    setEditing(null);
    setForm({
      ...emptyForm,
      purchaseDate: new Date().toISOString().slice(0, 10),
      isFree: !settings.lmsCheckout,
      paidAmount: !settings.lmsCheckout ? "0" : emptyForm.paidAmount,
      details: settings.payLater ? settings.payLaterMessage : "",
      status: settings.payLater && settings.lmsCheckout ? "pending" : "approved",
    });
    setError("");
    setMenuId(null);
    setOpen(true);
  }

  function editItem(row: Enroll) {
    setEditing(row);
    setForm({
      classId: row.classId ?? "",
      sectionId: row.sectionId ?? "",
      courseId: row.courseId,
      instructorId: row.instructorId ?? "",
      studentId: row.studentId,
      paidAmount: String(Number(row.paidAmount) || 0),
      details: row.details ?? "",
      paymentMethod: row.paymentMethod,
      purchaseDate: row.purchaseDate.slice(0, 10),
      isFree: row.isFree,
      status: row.status,
    });
    setError("");
    setMenuId(null);
    setOpen(true);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.courseId) {
      setError("Course is required.");
      return;
    }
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
        courseId: form.courseId,
        instructorId: form.instructorId,
        studentId: form.studentId,
        paidAmount: form.paidAmount,
        details: form.details,
        paymentMethod: form.paymentMethod,
        purchaseDate: form.purchaseDate,
        isFree: form.isFree,
        status: form.status,
      });
      if (editing) await api(`/learning/enrolls/${editing.id}`, { method: "PATCH", body });
      else await api("/learning/enrolls", { method: "POST", body });
      await load();
      setOpen(false);
      setEditing(null);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the enrollment.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(row: Enroll) {
    if (!confirm(`Delete enrollment for ${row.studentName}?`)) return;
    setError("");
    try {
      await api(`/learning/enrolls/${row.id}`, { method: "DELETE" });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the enrollment.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["Course", "Student", "Paid Amount", "Instructor", "Details", "Payment Method", "Purchase Date", "Free Course", "Status"],
        ...filtered.map((row) => [
          row.courseTitle,
          row.studentName,
          money(row.paidAmount),
          row.instructorName || "",
          row.details || "",
          labelMethod(row.paymentMethod),
          materialPrettyDate(row.purchaseDate),
          row.isFree ? "Yes" : "No",
          labelStatus(row.status),
        ]),
      ],
      format,
      "enroll-logs",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page clist-page el-page">
      <div className="aq-top print:hidden">
        <h1>Course Enroll Logs</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Course Enroll Logs</strong>
        </nav>
      </div>
      {error && !open ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <form
        className="aq-card gc-card os-card clist-criteria print:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          setApplied({ ...criteria });
          setPage(1);
        }}
      >
        <div className="clist-criteria-head">
          <h2>Select Criteria</h2>
          <button className="clist-add" type="button" onClick={openAdd}>
            <i className="fa-solid fa-plus" /> New Enroll
          </button>
        </div>
        <div className="gc-grid">
          <label>
            <span className="vb-label">Select Class</span>
            <select className={control} value={criteria.classId} onChange={(event) => setCriteria((current) => ({ ...current, classId: event.target.value, sectionId: "" }))}>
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
            <span className="vb-label">Select Course</span>
            <select className={control} value={criteria.courseId} onChange={(event) => setCriteria((current) => ({ ...current, courseId: event.target.value }))}>
              <option value="">Select Course</option>
              {courses.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Teacher</span>
            <select className={control} value={criteria.instructorId} onChange={(event) => setCriteria((current) => ({ ...current, instructorId: event.target.value }))}>
              <option value="">Select Teacher</option>
              {staff.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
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
          <h2>Enroll Logs</h2>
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
                {(
                  [
                    ["course", "Course"],
                    ["student", "Student"],
                    ["paid", "Paid Amount"],
                    ["instructor", "Instructor"],
                    ["details", "Details"],
                    ["payment", "Payment Method"],
                    ["date", "Purchase Date"],
                    ["free", "Free Course"],
                    ["status", "Status"],
                  ] as Array<[SortKey, string]>
                ).map(([key, label]) => (
                  <th key={key}>
                    <button className="sec-sort" type="button" onClick={() => {
                      if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
                      else {
                        setSortKey(key);
                        setSortDir(key === "date" ? "desc" : "asc");
                      }
                    }}>
                      <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} /> {label}
                    </button>
                  </th>
                ))}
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
                  <td colSpan={10}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.courseTitle}</td>
                    <td>{row.studentName}</td>
                    <td>{money(row.paidAmount)}</td>
                    <td>{row.instructorName || ""}</td>
                    <td>{row.details || "-"}</td>
                    <td>{labelMethod(row.paymentMethod)}</td>
                    <td>{materialPrettyDate(row.purchaseDate)}</td>
                    <td>{row.isFree ? "Yes" : "No"}</td>
                    <td>
                      <span className={`el-status is-${row.status}`}>{labelStatus(row.status)}</span>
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

      {open ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="enroll-modal-title">
          <form className="aq-modal sc-modal" onSubmit={(event) => void onSave(event)}>
            <header>
              <h2 id="enroll-modal-title">{editing ? "Edit Enroll" : "New Enroll"}</h2>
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
                    Select Course <i>*</i>
                  </span>
                  <select className={control} value={form.courseId} onChange={(event) => pickForm("courseId", event.target.value)} required>
                    <option value="">Select Course</option>
                    {courses.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">Select Teacher</span>
                  <select className={control} value={form.instructorId} onChange={(event) => pickForm("instructorId", event.target.value)}>
                    <option value="">Select Teacher</option>
                    {staff.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="vb-label">
                    Select Student <i>*</i>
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
                  <span className="vb-label">Paid Amount</span>
                  <input className={control} value={form.paidAmount} onChange={(event) => pickForm("paidAmount", event.target.value)} disabled={form.isFree} />
                </label>
                <label>
                  <span className="vb-label">Payment Method</span>
                  <select className={control} value={form.paymentMethod} onChange={(event) => pickForm("paymentMethod", event.target.value)}>
                    <option value="cash">Cash</option>
                    <option value="bank">Bank</option>
                    <option value="online">Online</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </label>
                <label>
                  <span className="vb-label">Purchase Date</span>
                  <input className={control} type="date" value={form.purchaseDate} onChange={(event) => pickForm("purchaseDate", event.target.value)} />
                </label>
                <label>
                  <span className="vb-label">Status</span>
                  <select className={control} value={form.status} onChange={(event) => pickForm("status", event.target.value)}>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
              </div>
              <label>
                <span className="vb-label">Details</span>
                <textarea className={`${control} vb-textarea`} rows={3} value={form.details} onChange={(event) => pickForm("details", event.target.value)} />
              </label>
              {settings.lmsCheckout ? null : <p className="cc-hint">LMS checkout is off, so this enroll is recorded as free.</p>}
              {settings.lmsCheckout && settings.payLater ? <p className="cc-hint">{settings.payLaterMessage} Due in {settings.payLaterDueDay} days if unpaid.</p> : null}
              <label className="ac-free">
                <span className={`clist-switch${form.isFree ? " is-on" : ""}`} onClick={() => pickForm("isFree", !form.isFree)} />
                Free Course
              </label>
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
