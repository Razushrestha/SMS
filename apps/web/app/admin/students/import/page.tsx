"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };

const TEMPLATE = [
  "firstName,lastName,rollNo,gender,dateOfBirth,admissionDate,email,phone,fatherName,fatherOccupation,fatherPhone,guardianRelation,guardianPhone,guardianEmail,bloodGroup,religion,category",
  "Asha,Shrestha,1,1,2018-06-08,2020-06-15,asha@school.test,9800000000,Ram Shrestha,Farmer,9800000001,F,9800000001,ram@school.test,9,5,General",
].join("\n");

function academicYears() {
  const year = new Date().getFullYear();
  return [year - 1, year, year + 1].map((item) => `${item}(Jan-Dec)`);
}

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
  const years = useMemo(academicYears, []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [academicSession, setAcademicSession] = useState(years[1] ?? "");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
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
    if (!classId) {
      setError("Class is required.");
      return;
    }
    if (!sectionId) {
      setError("Section is required.");
      return;
    }
    if (!rows.length) {
      setError("Choose an Excel or CSV file first.");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ created: number; errors: Array<{ row: number; message: string }> }>("/students/import", {
        method: "POST",
        body: JSON.stringify({ rows, classId, sectionId, academicSession }),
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
    <section className="sa-page si-page">
      <div className="aq-top">
        <h1>Student Import</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students/new">Student Admission</Link>
          <span>|</span>
          <strong>Student Import</strong>
        </nav>
      </div>

      <div className="sa-shell">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <div className="sa-actions">
            <a className="sa-sample" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="student-import-sample.csv">
              Download Sample File <i className="fa-solid fa-download" />
            </a>
            <Link className="os-fab" href="/admin" title="Dashboard">
              <i className="fa-solid fa-house" />
            </Link>
          </div>
        </div>

        {error ? <p className="sl-error">{error}</p> : null}
        {note ? <p className="sl-note">{note}</p> : null}

        <article className="sa-card sa-rules">
          <ol>
            <li>Your CSV data should be in the format download file. The first line of your CSV file should be the column headers as in the table example. Also make sure that your file is UTF-8 to avoid unnecessary encoding problems.</li>
            <li>If the column you are trying to import is date make sure that is formatted in format Y-m-d (2018-06-08).</li>
            <li>Duplicate &quot;Roll Number&quot; (unique in section) rows will not be imported. Roll No used or not you can get from student report page search on class &amp; section</li>
            <li>Duplicate &quot;Guardian email &amp; Guardian Phone&quot; rows will not be imported. Guardian email &amp; Guardian Phone used or not you can get from student report page search on class &amp; section</li>
            <li>For student &quot;Gender&quot; use ID (1=Male, 2=Female, 3=Others, ).</li>
            <li>For student &quot;Blood Group&quot; use id (9=A+, 10=O+, 11=B+, 12=AB+, 13=A-, 14=O-, 15=B-, 16=AB-, ).</li>
            <li>For student &quot;Religion&quot; use ID( 4=Islam, 5=Hinduism, 6=Sikhism, 7=Buddhism, 8=Protestantism, ).</li>
            <li>For relation with guardian (F=Father, M=Mother, O=Other)</li>
            <li>Please follow this date format(2020-06-15) for Date of birth &amp; Admission date</li>
          </ol>
        </article>

        <div className="sa-import-row">
          <label className="sa-field">
            <span>Academic Year *</span>
            <select value={academicSession} onChange={(event) => setAcademicSession(event.target.value)}>
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Class *</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
              }}
            >
              <option value="">Class *</option>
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
              <option value="">Section *</option>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Excel file</span>
            <span className="sa-file">
              <em>{fileName}</em>
              <input ref={fileRef} type="file" accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => onFile(event.target.files?.[0])} />
              <button type="button" onClick={() => fileRef.current?.click()}>
                Browse
              </button>
            </span>
          </label>
        </div>

        <div className="sa-bulk">
          <button className="sa-save" type="button" disabled={saving} onClick={() => void importRows()}>
            <i className="fa-solid fa-check" /> {saving ? "Saving…" : "Save Bulk Students"}
          </button>
        </div>
      </div>
    </section>
  );
}
