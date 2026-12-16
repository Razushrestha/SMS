"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api, type Institute } from "@/lib/api";
import { today } from "@/lib/dates";

type Student = { id: string; name: string; registrationNo: string; classId: string; className: string; fatherName: string | null };
type ClassRow = { id: string; name: string };
type Template = { id: string; name: string; conduct: string; duesNote: string };
type Issued = { id: string; template: string; recipient: string | null; certificateDate: string };
type Print = {
  text: string;
  name: string;
  date: string;
  reason: string;
  conduct: string;
  duesNote: string;
  template?: string;
  admissionNumber?: string;
  className?: string;
};

function CertificatePreview({
  printed,
  institute,
}: {
  printed: Print;
  institute: Institute | null;
}) {
  return (
    <article className="esk-certificate">
      <div className="esk-certificate-brand">
        {institute?.logoUrl ? <img alt="" src={institute.logoUrl} /> : <i className="fa-light fa-building-columns text-3xl text-[var(--esk-purple)]" />}
        <h2>{institute?.name ?? "School"}</h2>
        <p>
          {institute?.address}
          {institute?.phone ? ` · ${institute.phone}` : ""}
        </p>
      </div>
      <h1 className="esk-certificate-title">{printed.template || "Certificate"}</h1>
      <div className="esk-certificate-body">
        <p>{printed.text}</p>
      </div>
      <div className="esk-certificate-meta">
        <div>
          <span>Recipient</span>
          <strong>{printed.name}</strong>
        </div>
        <div>
          <span>Date</span>
          <strong>{printed.date}</strong>
        </div>
        {printed.admissionNumber ? (
          <div>
            <span>Admission No</span>
            <strong>{printed.admissionNumber}</strong>
          </div>
        ) : null}
        {printed.className ? (
          <div>
            <span>Class</span>
            <strong>{printed.className}</strong>
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default function GenerateCertificatePage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [classId, setClassId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [gap, setGap] = useState("");
  const [searched, setSearched] = useState(false);
  const [printed, setPrinted] = useState<Print | null>(null);
  const [issued, setIssued] = useState<Issued[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<ClassRow[]>("/classes"),
      api<Student[]>("/students"),
      api<Template[]>("/learning/certificate-templates"),
      api<{ institute: Institute }>("/institute"),
      api<Issued[]>("/learning/certificates"),
    ])
      .then(([classRows, people, templateRows, profile, issuedRows]) => {
        setClasses(classRows);
        setStudents(people);
        setTemplates(templateRows);
        setInstitute(profile.institute);
        setIssued(issuedRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const template = templates.find((item) => item.id === templateId);
  const gapPx = Number(gap);
  const results = useMemo(
    () => (searched ? (classId ? students.filter((student) => student.classId === classId) : students) : []),
    [searched, classId, students],
  );

  function onSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPrinted(null);
    if (!templateId) {
      setError("Certificate is required.");
      setSearched(false);
      return;
    }
    if (gap.trim()) {
      const n = Number(gap);
      if (!Number.isFinite(n) || n < 0) {
        setError("Grid gap must be a number in pixels.");
        setSearched(false);
        return;
      }
    }
    setSearched(true);
  }

  async function generate(student: Student) {
    if (!template) return;
    setBusy(true);
    setError("");
    try {
      const created = await api<{ id: string }>("/learning/certificates", {
        method: "POST",
        body: JSON.stringify({
          recipientType: "student",
          studentId: student.id,
          template: template.name,
          reason: template.name,
          date: today(),
          conduct: template.conduct,
          duesNote: template.duesNote,
        }),
      });
      setPrinted(await api<Print>(`/learning/certificates/${created.id}`));
      setIssued(await api<Issued[]>("/learning/certificates"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the certificate.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page gid-page cert-page">
      <div className="aq-top print:hidden">
        <h1>Certificate</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Bulk Print</span>
          <span>|</span>
          <strong>Certificate</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <form className="aq-card gc-card os-card gid-card print:hidden" onSubmit={onSearch}>
        <h2>Select Criteria</h2>
        <div className="gc-grid">
          <label>
            <span className="vb-label">Select Class</span>
            <select
              className={control}
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSearched(false);
              }}
            >
              <option value="">Select</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Certificate <i>*</i>
            </span>
            <select className={control} value={templateId} onChange={(event) => setTemplateId(event.target.value)} required>
              <option value="">Select Certificate *</option>
              {templates.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Grid Gap (px)</span>
            <input className={control} value={gap} onChange={(event) => setGap(event.target.value)} />
          </label>
        </div>
        <button className="esk-btn-primary gc-search" type="submit">
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>

      {searched ? (
        <div className="vb-list aq-card gc-results gid-results print:hidden">
          <div className="gc-print-bar">
            <h2>Student List</h2>
            {printed ? (
              <button className="esk-btn-primary" type="button" onClick={() => window.print()}>
                <i className="fa-light fa-print" /> Print
              </button>
            ) : null}
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Admission No</th>
                  <th>Student Name</th>
                  <th>Father Name</th>
                  <th>Class</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {results.length === 0 ? (
                  <tr>
                    <td colSpan={6}>&nbsp;</td>
                  </tr>
                ) : (
                  results.map((student, index) => (
                    <tr key={student.id}>
                      <td>{index + 1}</td>
                      <td>{student.registrationNo}</td>
                      <td>{student.name}</td>
                      <td>{student.fatherName || "—"}</td>
                      <td>{student.className}</td>
                      <td>
                        <button className="vb-select" type="button" disabled={busy} onClick={() => void generate(student)}>
                          Generate
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {results.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
          </div>
        </div>
      ) : null}

      {issued.length ? (
        <div className="vb-list aq-card gc-results gid-results print:hidden">
          <h2>Generated List</h2>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>Certificate</th>
                  <th>Student</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {issued.map((row, index) => (
                  <tr key={row.id}>
                    <td>{index + 1}</td>
                    <td>{row.template}</td>
                    <td>{row.recipient || "—"}</td>
                    <td>{row.certificateDate?.slice(0, 10)}</td>
                    <td>
                      <button className="vb-select" type="button" onClick={() => api<Print>(`/learning/certificates/${row.id}`).then(setPrinted)}>
                        Preview
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {printed ? (
        <div className="aq-card gc-print gid-results">
          <div className="gc-print-bar print:hidden">
            <h2>Certificate Preview</h2>
            <button className="esk-btn-primary" type="button" onClick={() => window.print()}>
              <i className="fa-light fa-print" /> Print
            </button>
          </div>
          <div className="gid-sheet" style={{ gap: `${Number.isFinite(gapPx) && gapPx > 0 ? gapPx : 0}px` }}>
            <CertificatePreview printed={printed} institute={institute} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
