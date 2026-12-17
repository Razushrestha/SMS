"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };

const TEMPLATE = ["registrationNo,status,note", "001,present,", "002,late,Bus delay", "003,absent,", "004,half_day,Left at noon"].join("\n");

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

export default function ImportAttendancePage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(today());
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const sections = useMemo(() => classes.find((item) => item.id === classId)?.sections ?? [], [classes, classId]);

  useEffect(() => {
    api<ClassRow[]>("/classes")
      .then(setClasses)
      .catch((err: Error) => setError(err.message));
  }, []);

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
    if (!classId) {
      setError("Class is required.");
      return;
    }
    if (sections.length && !sectionId) {
      setError("Section is required.");
      return;
    }
    if (!rows.length) {
      setError("Choose a CSV file first.");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ message: string; errors: Array<{ row: number; message: string }> }>("/attendance/students/import", {
        method: "POST",
        body: JSON.stringify({ classId, sectionId, date, rows }),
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
    <section className="ms-page att-page">
      <div className="aq-top">
        <h1>Import Attendance</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/attendance">Student Attendance</Link>
          <span>|</span>
          <strong>Import Attendance</strong>
        </nav>
      </div>
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}

      <article className="sa-card ms-criteria">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <div className="sa-actions">
            <a className="sa-sample" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="attendance-import-sample.csv">
              Download Sample File <i className="fa-solid fa-download" />
            </a>
            <Link className="os-fab" href="/admin" title="Dashboard">
              <i className="fa-solid fa-house" />
            </Link>
          </div>
        </div>
        <article className="sa-card sa-rules">
          <ol>
            <li>Use the sample CSV. The first line must be column headers: registrationNo, status, note.</li>
            <li>Status values: present, late, absent, half_day (or 1, 2, 3, 4).</li>
            <li>Admission numbers must already belong to the selected class and section.</li>
          </ol>
        </article>
        <div className="att-filters">
          <label className="sa-field">
            <span>Class *</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
              }}
            >
              <option value="">Select Class *</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Section *</span>
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
              <option value="">Select Section *</option>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Attendance Date *</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="sa-field">
            <span>CSV file</span>
            <span className="sa-file">
              <em>{fileName}</em>
              <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={(event) => onFile(event.target.files?.[0])} />
              <button type="button" onClick={() => fileRef.current?.click()}>
                Browse
              </button>
            </span>
          </label>
        </div>
        <div className="att-save">
          <button className="sa-save" type="button" disabled={saving} onClick={() => void importRows()}>
            {saving ? "Saving…" : "Save Attendance"}
          </button>
        </div>
      </article>
    </section>
  );
}
