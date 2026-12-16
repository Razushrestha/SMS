"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { emptyInvoicePrint, invoiceCopies, type InvoicePrint } from "@/lib/invoice-print";

type Student = { id: string; name: string; registrationNo: string; classId: string; sectionId: string | null };
type Invoice = {
  id: string;
  receiptNo: string;
  registrationNo: string;
  name: string;
  className: string;
  month: string;
  total: string;
  deposited: string;
  owing: string;
  status: string;
};

export default function FeesInvoiceBulkPrintPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [rows, setRows] = useState<Invoice[] | null>(null);
  const [print, setPrint] = useState<InvoicePrint>(emptyInvoicePrint);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const copies = invoiceCopies(print);
  const sectionOptions = classId ? sectionsForClass(classes, classId) : [];
  const studentOptions = useMemo(
    () =>
      students.filter((student) => {
        if (classId && student.classId !== classId) return false;
        if (sectionId && student.sectionId !== sectionId) return false;
        return true;
      }),
    [students, classId, sectionId],
  );

  useEffect(() => {
    Promise.all([api<ClassOption[]>("/classes"), api<Student[]>("/students"), api<InvoicePrint>("/fees/invoice-print")])
      .then(([classRows, people, printSettings]) => {
        setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
        setStudents(people);
        setPrint({ ...emptyInvoicePrint, ...printSettings });
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  async function onPrint(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (copies.length === 0) {
      setError("Turn on at least one showing page in Fees invoice Settings.");
      setRows(null);
      return;
    }
    setBusy(true);
    try {
      const query = new URLSearchParams();
      if (classId) query.set("classId", classId);
      if (sectionId) query.set("sectionId", sectionId);
      if (studentId) query.set("studentId", studentId);
      const invoices = await api<Invoice[]>(`/fees/invoices${query.size ? `?${query}` : ""}`);
      setRows(invoices);
      if (invoices.length) window.setTimeout(() => window.print(), 50);
    } catch (err) {
      setRows(null);
      setError(err instanceof Error ? err.message : "Could not load invoices.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page gid-page fib-page">
      <div className="aq-top print:hidden">
        <h1>Fees invoice Bulk Print</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Bulk Print</span>
          <span>|</span>
          <strong>Fees invoice Bulk Print</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <form className="aq-card gc-card os-card gid-card print:hidden" onSubmit={onPrint}>
        <h2>Select Criteria</h2>
        <div className="gc-grid">
          <label>
            <span className="vb-label">Class</span>
            <select
              className={control}
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
                setStudentId("");
                setRows(null);
              }}
            >
              <option value="">Select Class</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Section</span>
            <select
              className={control}
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                setStudentId("");
                setRows(null);
              }}
            >
              <option value="">Select Section</option>
              {sectionOptions.map((row: SectionOption) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Student</span>
            <select className={control} value={studentId} onChange={(event) => setStudentId(event.target.value)}>
              <option value="">Select Student</option>
              {studentOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name} · {row.registrationNo}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="esk-btn-primary gc-search" type="submit" disabled={busy}>
          <i className="fa-solid fa-print" /> Print
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>

      {rows ? (
        <div className="aq-card gc-results gid-results">
          <div className="gc-print-bar print:hidden">
            <h2>Invoice List</h2>
            <button className="esk-btn-primary" type="button" onClick={() => window.print()} disabled={rows.length === 0}>
              <i className="fa-light fa-print" /> Print
            </button>
          </div>
          {rows.length === 0 ? (
            <p className="sm-empty-msg">No Data Available In Table</p>
          ) : (
            <div className="fib-sheet">
              {rows.map((row) =>
                copies.map((copy) => (
                  <article className="esk-receipt" data-kind={print.invoiceType} key={`${row.id}-${copy.key}`}>
                    <header className="esk-receipt-head">
                      <i className="fa-light fa-file-invoice text-2xl text-[var(--esk-purple)]" />
                      <div>
                        <h2>
                          Fees {print.invoiceType} · {copy.label}
                        </h2>
                        <p>
                          {row.receiptNo} · {row.month}
                        </p>
                      </div>
                    </header>
                    <div className="esk-receipt-meta">
                      <div>
                        <span>Student</span>
                        <strong>{row.name}</strong>
                      </div>
                      <div>
                        <span>Registration</span>
                        <strong>{row.registrationNo}</strong>
                      </div>
                      <div>
                        <span>Class</span>
                        <strong>{row.className}</strong>
                      </div>
                      <div>
                        <span>Status</span>
                        <strong>{row.status}</strong>
                      </div>
                      <div>
                        <span>Total</span>
                        <strong>{row.total}</strong>
                      </div>
                      <div>
                        <span>Deposited</span>
                        <strong>{row.deposited}</strong>
                      </div>
                      <div>
                        <span>Owing</span>
                        <strong>{row.owing}</strong>
                      </div>
                    </div>
                    {copy.showSignature ? (
                      <div className="esk-receipt-sign">
                        <span>{copy.signature}</span>
                      </div>
                    ) : null}
                  </article>
                )),
              )}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
