"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { emptyIdCard, IdCardPreview, type IdCardForm, type IdCardPerson } from "../id-card-shared";
import { api } from "@/lib/api";

type Template = { id: string; title: string; role: string };
type Student = {
  id: string;
  name: string;
  registrationNo: string;
  className: string;
  fatherName: string | null;
  photoUrl: string | null;
};
type Employee = { id: string; name: string; status: string; staffCode?: string | null; staffRole?: string | null };

const ROLES = ["Student", "Admin", "Employee"] as const;

function asForm(row: IdCardForm) {
  return {
    ...emptyIdCard,
    ...row,
    pageWidthMm: row.pageWidthMm ?? "",
    pageHeightMm: row.pageHeightMm ?? "",
    photoWidthMm: row.photoWidthMm ?? "",
    photoHeightMm: row.photoHeightMm ?? "",
    topSpaceMm: row.topSpaceMm ?? "",
    bottomSpaceMm: row.bottomSpaceMm ?? "",
    leftSpaceMm: row.leftSpaceMm ?? "",
    rightSpaceMm: row.rightSpaceMm ?? "",
    backgroundImage: row.backgroundImage ?? "",
    profileImage: row.profileImage ?? "",
    logoImage: row.logoImage ?? "",
    signatureImage: row.signatureImage ?? "",
  };
}

export default function GenerateIdCardPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<Employee[]>([]);
  const [role, setRole] = useState("");
  const [cardId, setCardId] = useState("");
  const [gap, setGap] = useState("");
  const [template, setTemplate] = useState<IdCardForm | null>(null);
  const [people, setPeople] = useState<IdCardPerson[]>([]);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<Template[]>("/office/id-cards"), api<Student[]>("/students"), api<Employee[]>("/employees")])
      .then(([cards, studentRows, employeeRows]) => {
        setTemplates(cards);
        setStudents(studentRows);
        setStaff(employeeRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const matchingCards = useMemo(
    () => (role ? templates.filter((item) => item.role === role) : templates),
    [templates, role],
  );

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!role || !cardId || !gap.trim()) {
      setError("Role, ID card, and grid gap are required.");
      setSearched(false);
      return;
    }
    const n = Number(gap);
    if (!Number.isFinite(n) || n < 0) {
      setError("Grid gap must be a number in pixels.");
      return;
    }
    try {
      const card = await api<IdCardForm>(`/office/id-cards/${cardId}`);
      const nextPeople =
        role === "Student"
          ? students.map((student) => ({
              name: student.name,
              admissionNo: student.registrationNo,
              className: student.className,
              fatherName: student.fatherName ?? "",
              photoUrl: student.photoUrl,
            }))
          : (role === "Admin" ? staff.filter((person) => person.staffRole === "admin" || person.status === "active") : staff).map((person) => ({
              name: person.name,
              admissionNo: person.staffCode ?? "",
              className: person.staffRole ?? role,
            }));
      setTemplate(asForm(card));
      setPeople(nextPeople);
      await api(`/office/id-cards/${cardId}/generate`, {
        method: "POST",
        body: JSON.stringify({ gridGapPx: n, personCount: nextPeople.length }),
      });
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the ID card.");
    }
  }

  return (
    <section className="vb-page gid-page">
      <div className="aq-top print:hidden">
        <h1>Generate id Card</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Bulk Print</span>
          <span>|</span>
          <strong>Generate id Card</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <form className="aq-card gc-card os-card gid-card print:hidden" onSubmit={onSearch}>
        <h2>Select Criteria</h2>
        <div className="gc-grid">
          <label>
            <span className="vb-label">
              Select Role <i>*</i>
            </span>
            <select
              className={control}
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setCardId("");
                setSearched(false);
              }}
              required
            >
              <option value="">Select Role *</option>
              {ROLES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Select ID Card <i>*</i>
            </span>
            <select className={control} value={cardId} onChange={(event) => setCardId(event.target.value)} required>
              <option value="">Select Id Card *</option>
              {matchingCards.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Grid Gap (px) <i>*</i>
            </span>
            <input className={control} value={gap} onChange={(event) => setGap(event.target.value)} required />
          </label>
        </div>
        <button className="esk-btn-primary gc-search" type="submit">
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>

      {searched && template ? (
        <div className="aq-card gc-results gid-results">
          <div className="gc-print-bar print:hidden">
            <h2>
              {people.length} ID card{people.length === 1 ? "" : "s"}
            </h2>
            <button className="esk-btn-primary" type="button" onClick={() => window.print()}>
              <i className="fa-light fa-print" /> Print
            </button>
          </div>
          {people.length === 0 ? (
            <p className="sm-empty-msg">No Data Available In Table</p>
          ) : (
            <div className="gid-sheet" style={{ gap: `${Number(gap) || 0}px` }}>
              {people.map((person, index) => (
                <IdCardPreview key={`${person.name}-${index}`} form={template} person={person} />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
