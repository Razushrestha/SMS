"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Institute } from "@/lib/api";
import { materialCsv } from "@/lib/study-materials";

type Row = {
  id: string;
  registrationNo: string;
  name: string;
  fatherName: string | null;
  className: string;
  sectionName?: string;
  categoryName?: string;
  discount: string;
  admissionDate: string;
  dateOfBirth: string | null;
  age: number | null;
  gender: string | null;
  birthId: string | null;
  religion: string | null;
  caste: string | null;
  status: string;
};

type Report = { total: number; rows: Row[] };

const HEADERS = [
  "Admission No",
  "Name",
  "Father",
  "Class",
  "Section",
  "Category",
  "Discount",
  "Admission Date",
  "Date of Birth",
  "Age",
  "Gender",
  "Birth ID",
  "Religion",
  "Caste",
  "Status",
];

function cell(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return "";
  return String(value);
}

function tableRows(rows: Row[]) {
  return rows.map((row) => [
    row.registrationNo,
    row.name,
    cell(row.fatherName),
    cell(row.className),
    cell(row.sectionName),
    cell(row.categoryName),
    cell(row.discount),
    cell(row.admissionDate),
    cell(row.dateOfBirth),
    cell(row.age),
    cell(row.gender),
    cell(row.birthId),
    cell(row.religion),
    cell(row.caste),
    cell(row.status),
  ]);
}

export default function StudentExportPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    Promise.all([api<Report>("/students/info"), api<{ institute: Institute }>("/institute")])
      .then(([info, profile]) => {
        setReport(info);
        setInstitute(profile.institute);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  function exportCsv() {
    setError("");
    setMessage("");
    if (!report?.rows.length) {
      setError("No students to export.");
      return;
    }
    materialCsv([HEADERS, ...tableRows(report.rows)], "csv", "all-student-export");
    setMessage("CSV downloaded.");
  }

  function exportPdf() {
    setError("");
    setMessage("");
    if (!report?.rows.length) {
      setError("No students to export.");
      return;
    }
    window.print();
  }

  return (
    <section className="ms-page sx-page">
      <div className="aq-top print:hidden">
        <h1>Student Export</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Student Export</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {message ? <p className="sl-note print:hidden">{message}</p> : null}

      <article className="sa-card sx-card print:hidden">
        <h2>All Student Export</h2>
        <div className="sx-actions">
          <button className="sx-btn" type="button" onClick={exportCsv}>
            Export to CSV
          </button>
          <button className="sx-btn" type="button" onClick={exportPdf}>
            Export to PDF
          </button>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </article>

      <article className="sx-print">
        <h1>{institute?.name ?? "School"}</h1>
        <h2>All Student Export</h2>
        <p>{report?.total ?? 0} students</p>
        <table>
          <thead>
            <tr>
              {HEADERS.map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(report?.rows ?? []).map((row) => (
              <tr key={row.id}>
                {tableRows([row])[0].map((value, index) => (
                  <td key={`${row.id}-${index}`}>{value || "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </section>
  );
}
