"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageChrome } from "@/components/page-chrome";
import { JobLetterDoc, type JobLetter } from "@/components/job-letter-doc";
import { StaffAvatar } from "@/components/staff-avatar";
import { api } from "@/lib/api";

export default function JobLetterPage() {
  const params = useParams<{ id: string }>();
  const [letter, setLetter] = useState<JobLetter | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loginUrl, setLoginUrl] = useState("");

  useEffect(() => {
    setLoginUrl(`${window.location.origin}/login`);
    api<JobLetter>(`/learning/letters/job/${params.id}`)
      .then(setLetter)
      .catch((err: Error) => setError(err.message));
  }, [params.id]);

  async function printLetter() {
    setBusy(true);
    setError("");
    try {
      const doc = await api<JobLetter>("/learning/letters/job", {
        method: "POST",
        body: JSON.stringify({ employeeId: params.id }),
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

  return (
    <PageChrome
      icon="fa-light fa-envelope-open-text"
      crumbs={[{ label: "Employees", href: "/admin/employees" }, { label: "Job Letter" }]}
    >
      {error ? <p className="al-error print:hidden">{error}</p> : null}
      {letter ? (
        <>
          <section className="jl-profile print:hidden">
            <div className="jl-profile-main">
              <div className="jl-profile-photo"><StaffAvatar src={letter.photoUrl} name={letter.name} /></div>
              <div>
                <h2>{letter.name}</h2>
                <p>{letter.designation} · ID #{letter.staffCode}</p>
              </div>
            </div>
            <div className="jl-profile-actions">
              <span className={`jl-active ${letter.status}`}><i className="fa-light fa-check" /> {letter.status === "active" ? "Active" : "Inactive"}</span>
              <button className="esk-btn-primary" type="button" disabled={busy} onClick={() => void printLetter()}>
                <i className="fa-light fa-print" /> Print Job Letter
              </button>
            </div>
          </section>
          <section className="jl-login-card print:hidden">
            <h3><i className="fa-light fa-lock" /> Portal Login Details</h3>
            <div className="jl-login-grid">
              <div>
                <span><i className="fa-light fa-globe" /> Login URL</span>
                <strong>{(letter.loginUrl || loginUrl).replace(/^https?:\/\//, "")}</strong>
              </div>
              <div>
                <span><i className="fa-light fa-user" /> Username</span>
                <strong>{letter.username || "—"}</strong>
              </div>
              <div>
                <span><i className="fa-light fa-key" /> Password</span>
                <strong>{showPassword && letter.password ? letter.password : "Shown once on print"}</strong>
              </div>
            </div>
          </section>
          <div className="al-print-wrap print-only">
            <JobLetterDoc letter={letter} showPassword={showPassword} />
          </div>
        </>
      ) : (
        <p className="text-sm text-[var(--esk-muted)] print:hidden">Loading job letter…</p>
      )}
    </PageChrome>
  );
}
