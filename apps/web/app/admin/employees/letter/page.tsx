"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { JobLetterDoc, type JobLetter } from "@/components/job-letter-doc";
import { StaffAvatar } from "@/components/staff-avatar";
import { api } from "@/lib/api";
import { roleLabel } from "@/lib/school";

type Employee = {
  id: string;
  staffCode: string;
  name: string;
  staffRole: string;
  designation?: string;
  phone: string;
  photoUrl: string | null;
  status: string;
};

export default function JobLetterHubPage() {
  const [rows, setRows] = useState<Employee[]>([]);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Employee | null>(null);
  const [letter, setLetter] = useState<JobLetter | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loginUrl, setLoginUrl] = useState("");

  useEffect(() => {
    api<Employee[]>("/employees")
      .then(setRows)
      .catch((err: Error) => setError(err.message));
    setLoginUrl(`${window.location.origin}/login`);
  }, []);

  const active = useMemo(() => rows.filter((row) => row.status === "active"), [rows]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return active.filter((row) =>
      `${row.name} ${row.staffCode} ${row.designation ?? ""} ${roleLabel(row.staffRole)}`.toLowerCase().includes(needle),
    );
  }, [active, query]);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLetter(null);
    setShowPassword(false);
    if (!query.trim()) {
      setPicked(null);
      return;
    }
    if (!filtered.length) {
      setPicked(null);
      setError("No active employee matched that name, ID, or designation.");
      return;
    }
    if (filtered.length === 1) await openPreview(filtered[0]);
  }

  async function openPreview(row: Employee) {
    setPicked(row);
    setError("");
    try {
      const doc = await api<JobLetter>(`/learning/letters/job/${row.id}`);
      setLetter(doc);
      setShowPassword(false);
    } catch (err) {
      setLetter(null);
      setError(err instanceof Error ? err.message : "Could not load the job letter");
    }
  }

  async function printLetter() {
    if (!picked) return;
    setBusy(true);
    setError("");
    try {
      const doc = await api<JobLetter>("/learning/letters/job", {
        method: "POST",
        body: JSON.stringify({ employeeId: picked.id }),
      });
      setLetter(doc);
      setShowPassword(Boolean(doc.password));
      window.setTimeout(() => window.print(), 250);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not print the job letter");
    } finally {
      setBusy(false);
    }
  }

  const portalUrl = letter?.loginUrl || loginUrl;
  const username = letter?.username || "";
  const password = showPassword && letter?.password ? letter.password : "";

  return (
    <PageChrome
      icon="fa-light fa-envelope-open-text"
      crumbs={[
        { label: "Employees", href: "/admin/employees" },
        { label: picked ? "Job Letter" : "Job Letter Search" },
      ]}
    >
      {error ? <p className="al-error print:hidden">{error}</p> : null}

      {!picked ? (
        <div className="al-search-card jl-search print:hidden">
          <span className="al-search-icon"><i className="fa-light fa-file-pen" /></span>
          <h1>Generate Job Letter</h1>
          <p>Search an active employee by name, ID, or designation to print their job letter.</p>
          <form className="jl-search-row" onSubmit={search}>
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setError(""); }}
              placeholder="Search employee..."
            />
            <button type="submit" aria-label="Search"><i className="fa-light fa-magnifying-glass" /></button>
          </form>
          <p className="jl-search-count"><i className="fa-light fa-circle-info" /> {active.length} employee(s) available</p>
          {query.trim() && filtered.length > 1 ? (
            <ul className="al-hit-list">
              {filtered.map((hit) => (
                <li key={hit.id}>
                  <button type="button" onClick={() => void openPreview(hit)}>
                    <strong>{hit.name}</strong>
                    <span>{hit.staffCode} · {hit.designation || roleLabel(hit.staffRole)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <div className="print:hidden">
          <section className="jl-profile">
            <div className="jl-profile-main">
              <div className="jl-profile-photo"><StaffAvatar src={picked.photoUrl} name={picked.name} /></div>
              <div>
                <h2>{picked.name}</h2>
                <p>{picked.designation || roleLabel(picked.staffRole)} · ID #{picked.staffCode}</p>
              </div>
            </div>
            <div className="jl-profile-actions">
              <span className={`jl-active ${picked.status}`}><i className="fa-light fa-check" /> {picked.status === "active" ? "Active" : "Inactive"}</span>
              <button className="esk-btn-primary" type="button" disabled={busy} onClick={() => void printLetter()}>
                <i className="fa-light fa-print" /> Print Job Letter
              </button>
            </div>
          </section>

          <section className="jl-login-card">
            <h3><i className="fa-light fa-lock" /> Portal Login Details</h3>
            <div className="jl-login-grid">
              <div>
                <span><i className="fa-light fa-globe" /> Login URL</span>
                <strong>{portalUrl.replace(/^https?:\/\//, "")}</strong>
              </div>
              <div>
                <span><i className="fa-light fa-user" /> Username</span>
                <strong>{username || "—"}</strong>
              </div>
              <div>
                <span><i className="fa-light fa-key" /> Password</span>
                <strong>{password || (letter?.passwordNote ? "Shown once on print" : "—")}</strong>
              </div>
            </div>
          </section>

          <button
            className="al-back-link"
            type="button"
            onClick={() => {
              setPicked(null);
              setLetter(null);
              setShowPassword(false);
            }}
          >
            Search another employee
          </button>
        </div>
      )}

      {letter ? (
        <div className="al-print-wrap print-only">
          <JobLetterDoc letter={letter} showPassword={showPassword} />
        </div>
      ) : null}
    </PageChrome>
  );
}
