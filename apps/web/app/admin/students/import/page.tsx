"use client";

import { useState } from "react";
import Link from "next/link";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

const TEMPLATE = [
  "name,registrationNo,className,admissionDate,discountPercent,smsPhone,gender,fatherName,fatherMobile,motherName,motherMobile",
  "Example Student,004,Grade 1,2026-12-11,0,+9779800000000,female,Ram Father,9800000001,Sita Mother,9800000002",
].join("\n");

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

export default function ImportStudentsPage() {
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  function onFile(file?: File) {
    if (!file) return;
    setError("");
    setNote("");
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(String(reader.result ?? ""));
      if (!parsed.length) {
        setError("The file has a header but no student rows.");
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
    setSaving(true);
    try {
      const result = await api<{ created: number; errors: Array<{ row: number; message: string }> }>("/students/import", {
        method: "POST",
        body: JSON.stringify({ rows }),
      });
      setNote(`Imported ${result.created} student${result.created === 1 ? "" : "s"}.`);
      if (result.errors.length) {
        setError(result.errors.map((item) => `Row ${item.row}: ${item.message}`).join(" "));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import students");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageChrome
      icon="fa-light fa-file-import"
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Admission Form", href: "/admin/students/new" }, { label: "Import Students" }]}
      actions={<Link className="esk-btn-ghost" href="/admin/students/new">Admission Form</Link>}
    >
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}
      <section className="af-card">
        <h1><span>1</span> Upload CSV</h1>
        <p className="af-hint">Use the same fields as the admission form. Class must match an existing class name. Up to 200 rows.</p>
        <div className="af-grid">
          <label className="af-field">
            <span>CSV file</span>
            <input type="file" accept=".csv,text/csv" onChange={(event) => onFile(event.target.files?.[0])} />
          </label>
        </div>
        <div className="af-footer" style={{ justifyContent: "flex-start", marginTop: 16, padding: 0, background: "transparent", boxShadow: "none" }}>
          <a className="af-reset" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="student-import-template.csv">
            Download template
          </a>
          <button className="af-submit" type="button" disabled={!rows.length || saving} onClick={() => void importRows()}>
            <i className="fa-solid fa-check" /> Import {rows.length ? `${rows.length}` : ""} students
          </button>
        </div>
      </section>
    </PageChrome>
  );
}
