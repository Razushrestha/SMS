"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

type EvaluationSettings = {
  evaluationEnabled: boolean;
  approvalMode: "auto" | "manual";
  submittedBy: "student" | "parent";
  submissionTime: "any" | "fixed";
};

const defaults: EvaluationSettings = {
  evaluationEnabled: true,
  approvalMode: "auto",
  submittedBy: "student",
  submissionTime: "any",
};

export default function EvaluationSettingsPage() {
  const [form, setForm] = useState<EvaluationSettings>(defaults);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"evaluation" | "submission" | null>(null);

  useEffect(() => {
    api<EvaluationSettings>("/hr/evaluation-settings")
      .then((row) => setForm({ ...defaults, ...row }))
      .catch((err: Error) => setError(err.message));
  }, []);

  function pick<K extends keyof EvaluationSettings>(key: K, value: EvaluationSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setNote("");
  }

  async function save(event: FormEvent, kind: "evaluation" | "submission") {
    event.preventDefault();
    setBusy(kind);
    setError("");
    setNote("");
    try {
      const body =
        kind === "evaluation"
          ? { evaluationEnabled: form.evaluationEnabled, approvalMode: form.approvalMode }
          : { submittedBy: form.submittedBy, submissionTime: form.submissionTime };
      setForm({ ...defaults, ...(await api<EvaluationSettings>("/hr/evaluation-settings", { method: "PATCH", body: JSON.stringify(body) })) });
      setNote(kind === "evaluation" ? "Evaluation settings saved." : "Submission settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="vb-page brs-page tes-page">
      <div className="aq-top print:hidden">
        <h1>Teacher Evaluation Setting</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Teacher Evaluation</span>
          <span>|</span>
          <strong>Settings</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      {note ? <p className="brs-ok print:hidden">{note}</p> : null}

      <div className="brs-grid tes-grid">
        <form className="aq-card brs-card tes-card" onSubmit={(event) => void save(event, "evaluation")}>
          <h2>Evaluation Settings</h2>
          <p className="tes-legend">Evaluation</p>
          <div className="brs-options">
            <label>
              <input type="radio" name="evaluationEnabled" checked={form.evaluationEnabled} onChange={() => pick("evaluationEnabled", true)} />
              Enable
            </label>
            <label>
              <input type="radio" name="evaluationEnabled" checked={!form.evaluationEnabled} onChange={() => pick("evaluationEnabled", false)} />
              Disable
            </label>
          </div>
          <p className="tes-legend">Evaluation Approval</p>
          <div className="brs-options">
            <label>
              <input type="radio" name="approvalMode" checked={form.approvalMode === "auto"} onChange={() => pick("approvalMode", "auto")} />
              Auto
            </label>
            <label>
              <input type="radio" name="approvalMode" checked={form.approvalMode === "manual"} onChange={() => pick("approvalMode", "manual")} />
              Manual
            </label>
          </div>
          <button className="brs-save" disabled={busy !== null} type="submit">
            {busy === "evaluation" ? "SAVING…" : "SAVE"}
          </button>
        </form>

        <form className="aq-card brs-card tes-card" onSubmit={(event) => void save(event, "submission")}>
          <h2>Submission Settings</h2>
          <p className="tes-legend">Submitted By</p>
          <div className="brs-options">
            <label>
              <input type="radio" name="submittedBy" checked={form.submittedBy === "student"} onChange={() => pick("submittedBy", "student")} />
              Student
            </label>
            <label>
              <input type="radio" name="submittedBy" checked={form.submittedBy === "parent"} onChange={() => pick("submittedBy", "parent")} />
              Parent
            </label>
          </div>
          <p className="tes-legend">Submission Time</p>
          <div className="brs-options">
            <label>
              <input type="radio" name="submissionTime" checked={form.submissionTime === "any"} onChange={() => pick("submissionTime", "any")} />
              Any Time
            </label>
            <label>
              <input type="radio" name="submissionTime" checked={form.submissionTime === "fixed"} onChange={() => pick("submissionTime", "fixed")} />
              Fixed Time
            </label>
          </div>
          <button className="brs-save" disabled={busy !== null} type="submit">
            {busy === "submission" ? "SAVING…" : "SAVE"}
          </button>
        </form>
      </div>
      <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
        <i className="fa-solid fa-house" />
      </Link>
    </section>
  );
}
