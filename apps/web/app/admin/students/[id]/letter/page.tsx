"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageChrome } from "@/components/page-chrome";
import { AdmissionLetterDoc, type AdmissionLetter } from "@/components/admission-letter-doc";
import { api } from "@/lib/api";
import { usePortalStudent } from "@/lib/portal-student";

export default function AdmissionLetterPage() {
  const params = useParams<{ id: string }>();
  const { ready, isStudent } = usePortalStudent();
  const [letter, setLetter] = useState<AdmissionLetter | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<AdmissionLetter>(`/learning/letters/admission/${params.id}`)
      .then(setLetter)
      .catch((err: Error) => setError(err.message));
  }, [params.id]);

  async function generate() {
    setError("");
    try {
      const doc = await api<AdmissionLetter>("/learning/letters/admission", {
        method: "POST",
        body: JSON.stringify({ studentId: params.id }),
      });
      setLetter(doc);
      setShowPassword(Boolean(doc.password) && !isStudent);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the letter");
    }
  }

  if (!ready) {
    return (
      <PageChrome icon="fa-light fa-envelope-open-text" crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Admission Letter" }]}>
        <p className="text-sm text-[var(--esk-muted)]">Loading admission letter…</p>
      </PageChrome>
    );
  }

  return (
    <PageChrome
      icon="fa-light fa-envelope-open-text"
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Admission Letter" }]}
      actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {!isStudent ? (
            <button className="esk-btn-primary" type="button" onClick={() => void generate().then(() => window.setTimeout(() => window.print(), 200))}>
              <i className="fa-light fa-print" /> Print Admission Letter
            </button>
          ) : (
            <button className="esk-btn-primary" type="button" onClick={() => window.print()}>
              <i className="fa-light fa-print" /> Print
            </button>
          )}
          <button className="esk-btn-ghost" type="button" onClick={() => window.print()}>
            <i className="fa-light fa-file-pdf" /> Get PDF
          </button>
        </div>
      }
    >
      {error ? <p className="al-error print:hidden">{error}</p> : null}
      {letter ? <AdmissionLetterDoc letter={letter} showPassword={showPassword && !isStudent} /> : <p className="text-sm text-[var(--esk-muted)]">Loading admission letter…</p>}
    </PageChrome>
  );
}
