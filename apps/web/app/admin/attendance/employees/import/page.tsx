"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { staffRoles } from "@/lib/school";

const TEMPLATE = ["staffCode,status,note", "EMP-0001,present,", "EMP-0002,leave,Approved leave", "EMP-0003,absent,"].join("\n");

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const header = (lines.shift() ?? "").split(",").map((cell) => cell.trim());
  return lines.map((line) => {
    const cells = line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, ""));
    const row: Record<string, string> = {};
    header.forEach((key, index) => {
      if (key) row[key] = cells[index] ?? "";
    });
    return row;
  });
}

export default function ImportStaffAttendancePage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [staffRole, setStaffRole] = useState("");
  const [date, setDate] = useState(today());
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  function onFile(file?: File) {
    if (!file) return;
    setError("");
    setNote("");
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(String(reader.result ?? ""));
      if (!parsed.length) {
        setError("The file has a header but no attendance rows.");
        setRows([]);
        return;
      }
      setRows(parsed);
    };
    reader.readAsText(file);
  }

  async function importRows() {
    setError("");
    setNote("");
    if (!staffRole) {
      setError("Role is required.");
      return;
    }
    if (!date) {
      setError("Attendance date is required.");
      return;
    }
    if (!rows.length) {
      setError("Choose a CSV file first.");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ message: string; errors: Array<{ row: number; message: string }> }>("/attendance/employees/import", {
        method: "POST",
        body: JSON.stringify({ staffRole, date, rows }),
      });
      setNote(result.message);
      if (result.errors?.length) setError(result.errors.map((item) => `Row ${item.row}: ${item.message}`).join(" "));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import attendance");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="ms-page att-page satt-page">
      <div className="aq-top">
        <h1>Import Attendance</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/attendance/employees">Staff Attendance</Link>
          <span>|</span>
          <strong>Import Attendance</strong>
        </nav>
      </div>
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}

      <article className="sa-card ms-criteria hw-criteria satt-criteria">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <a className="sa-sample" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="staff-attendance-import.csv">
            Download Sample File <i className="fa-solid fa-download" />
          </a>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <article className="sa-card sa-rules">
          <ol>
            <li>Use the sample CSV. The first line must be column headers: staffCode, status, note.</li>
            <li>Status values: present, leave, absent (or 1, 2, 3).</li>
            <li>Staff numbers must already belong to the selected role.</li>
          </ol>
        </article>
        <div className="satt-filters">
          <label className="sa-field">
            <span>
              Role <i>*</i>
            </span>
            <select value={staffRole} onChange={(event) => setStaffRole(event.target.value)}>
              <option value="">Select Role *</option>
              {staffRoles.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Attendance Date <i>*</i>
            </span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="sa-field satt-file">
            <span>CSV file</span>
            <span className="sa-file">
              <em>{fileName || "Choose file"}</em>
              <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={(event) => onFile(event.target.files?.[0])} />
              <button type="button" onClick={() => fileRef.current?.click()}>
                Browse
              </button>
            </span>
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="button" disabled={saving} onClick={() => void importRows()}>
            {saving ? "Saving…" : "Save Attendance"}
          </button>
        </div>
      </article>
    </section>
  );
}
