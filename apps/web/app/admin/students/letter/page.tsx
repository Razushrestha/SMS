"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageChrome } from "@/components/page-chrome";
import { AdmissionLetterDoc, type AdmissionLetter } from "@/components/admission-letter-doc";
import { api } from "@/lib/api";
import { usePortalStudent } from "@/lib/portal-student";

type Hit = {
  id: string;
  name: string;
  registrationNo: string;
  className: string;
  admissionDate: string;
  status: string;
  photoUrl: string | null;
  portalUsername: string | null;
};

function formatDoa(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))),
  );
  return `${match[3]} ${month}, ${match[1]}`;
}

export default function AdmissionLetterHubPage() {
  const router = useRouter();
  const { ready, isStudent, me, error: portalError } = usePortalStudent();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [picked, setPicked] = useState<Hit | null>(null);
  const [letter, setLetter] = useState<AdmissionLetter | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (isStudent && me) {
      router.replace(`/admin/students/${me.id}/letter`);
    }
  }, [ready, isStudent, me, router]);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLetter(null);
    setShowPassword(false);
    const text = query.trim();
    if (!text) {
      setHits([]);
      setPicked(null);
      return;
    }
    try {
      const rows = await api<Hit[]>(`/students/lookup?q=${encodeURIComponent(text)}`);
      setHits(rows);
      setPicked(rows.length === 1 ? rows[0] : null);
      if (!rows.length) setError("No student matched that name or registration number.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not search students");
    }
  }

  async function openLetter(reveal: boolean) {
    if (!picked) return;
    setError("");
    setBusy(true);
    try {
      const doc = reveal
        ? await api<AdmissionLetter>("/learning/letters/admission", {
            method: "POST",
            body: JSON.stringify({ studentId: picked.id }),
          })
        : await api<AdmissionLetter>(`/learning/letters/admission/${picked.id}`);
      setLetter(doc);
      setShowPassword(Boolean(reveal && doc.password));
      window.setTimeout(() => window.print(), 250);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the admission letter");
    } finally {
      setBusy(false);
    }
  }

  if (!ready || (isStudent && me)) {
    return <p className="text-sm text-[var(--esk-muted)]">Opening your admission letter…</p>;
  }

  return (
    <PageChrome
      icon="fa-solid fa-graduation-cap"
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Admission Letter" }]}
    >
      {error || portalError ? <p className="al-error print:hidden">{error || portalError}</p> : null}

      {!picked ? (
        <div className="al-search-card print:hidden">
          <span className="al-search-icon"><i className="fa-light fa-file-lines" /></span>
          <h1>Generate Admission Letter</h1>
          <p>Search for a student by name or registration number to generate their admission letter.</p>
          <form className="al-search-row" onSubmit={search}>
            <label className="al-search-input">
              <i className="fa-light fa-magnifying-glass" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student by name or registration" />
            </label>
            <button className="al-search-btn" type="submit">→ Search</button>
          </form>
          {hits.length > 1 ? (
            <ul className="al-hit-list">
              {hits.map((hit) => (
                <li key={hit.id}>
                  <button type="button" onClick={() => setPicked(hit)}>
                    <strong>{hit.name}</strong>
                    <span>{hit.registrationNo} · {hit.className}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <div className="al-preview-grid print:hidden">
          <article className="al-preview-card">
            <div className="al-preview-photo">
              {picked.photoUrl ? <img src={picked.photoUrl} alt="" /> : <i className="fa-light fa-user" />}
            </div>
            <div className="al-preview-meta">
              <div className="al-chip"><i className="fa-light fa-id-card" /> Reg: <strong>{picked.registrationNo}</strong></div>
              <div className="al-chip"><i className="fa-light fa-chalkboard" /> Class: <strong>{picked.className}</strong></div>
              <div className="al-chip"><i className="fa-light fa-calendar" /> DOA: <strong>{formatDoa(picked.admissionDate)}</strong></div>
              <div className={`al-status ${picked.status}`}>
                <i /> {picked.status === "active" ? "Active" : "Inactive"}
              </div>
              <div className="al-chip"><i className="fa-light fa-user" /> Username: <strong>{picked.portalUsername || ""}</strong></div>
              <div className="al-chip"><i className="fa-light fa-lock" /> Password: <strong /></div>
            </div>
          </article>
          <aside className="al-preview-actions">
            <button className="al-print-btn" type="button" disabled={busy} onClick={() => void openLetter(true)}>
              <i className="fa-light fa-print" /> Print Admission Letter
            </button>
            <button className="al-pdf-btn" type="button" disabled={busy} onClick={() => void openLetter(true)}>
              <i className="fa-light fa-file-pdf" /> Get PDF
            </button>
            <button
              className="al-back-link"
              type="button"
              onClick={() => {
                setPicked(null);
                setLetter(null);
                setHits([]);
              }}
            >
              Search another student
            </button>
          </aside>
        </div>
      )}

      {letter ? (
        <div className="al-print-wrap print-only">
          <AdmissionLetterDoc letter={letter} showPassword={showPassword} />
        </div>
      ) : null}
    </PageChrome>
  );
}
