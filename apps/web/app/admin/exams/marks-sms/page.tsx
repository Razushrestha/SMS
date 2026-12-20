"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ExamSection } from "@/components/exam-section";
import { type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";

type ExamType = { id: string; name: string };
type SendResult = { sent: number; optedOut: number; skipped: number; total: number; examName: string; className: string };

const receivers = [
  { id: "students", label: "Students" },
  { id: "parents", label: "Parents" },
  { id: "both", label: "Students & Parents" },
];

export default function SendMarksBySmsPage() {
  const [types, setTypes] = useState<ExamType[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [typeId, setTypeId] = useState("");
  const [classId, setClassId] = useState("");
  const [receiver, setReceiver] = useState("");
  const [result, setResult] = useState<SendResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<ExamType[]>("/learning/exam-types"), api<ClassOption[]>("/classes")])
      .then(([typeRows, classRows]) => {
        setTypes(typeRows);
        setClasses(classRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  async function onSend(event: FormEvent) {
    event.preventDefault();
    if (!typeId || !classId || !receiver) {
      setError("Exam, class, and receiver are required.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await api<SendResult>("/learning/exam-marks-sms", { method: "POST", body: JSON.stringify({ typeId, classId, receiver }) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send marks by SMS.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ExamSection group="Examinations" title="Send Marks By Sms" error={error}>
      <form className="sa-card ms-criteria esch-card esms-card print:hidden" onSubmit={(event) => void onSend(event)}>
        <div className="sa-toolbar">
          <h2>Send Marks Via SMS</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="esch-filters">
          <label className="sa-field">
            <span className="sr-only">
              Exam <i>*</i>
            </span>
            <select value={typeId} onChange={(event) => setTypeId(event.target.value)} required>
              <option value="">Select Exam *</option>
              {types.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sr-only">
              Class <i>*</i>
            </span>
            <select value={classId} onChange={(event) => setClassId(event.target.value)} required>
              <option value="">Select Class *</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sr-only">
              Receiver <i>*</i>
            </span>
            <select value={receiver} onChange={(event) => setReceiver(event.target.value)} required>
              <option value="">Select Receiver *</option>
              {receivers.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ms-search esms-send">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Sending…" : "Send Marks Via SMS"}
          </button>
        </div>
      </form>
      {result ? (
        <p className="esms-result">
          Queued {result.sent} SMS for {result.examName} / {result.className}
          {result.optedOut ? ` · ${result.optedOut} opted out` : ""}
          {result.skipped ? ` · ${result.skipped} with no phone` : ""}.
        </p>
      ) : null}
    </ExamSection>
  );
}
