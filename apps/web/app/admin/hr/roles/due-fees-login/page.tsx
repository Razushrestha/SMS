"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function DueFeesLoginPage() {
  const [allowed, setAllowed] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ allowed: boolean }>("/hr/due-fees-login")
      .then((row) => setAllowed(row.allowed))
      .catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    try {
      const saved = await api<{ allowed: boolean }>("/hr/due-fees-login", { method: "PATCH", body: JSON.stringify({ allowed }) });
      setAllowed(saved.allowed);
      setNote(saved.allowed ? "Students with due fees can sign in." : "Students with due fees cannot sign in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save permission.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page brs-page tes-page">
      <div className="aq-top print:hidden">
        <h1>Due Fees Login Permission</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Role & Permission</span>
          <span>|</span>
          <strong>Due Fees Login Permission</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      {note ? <p className="brs-ok print:hidden">{note}</p> : null}

      <form className="aq-card brs-card tes-card" onSubmit={(event) => void save(event)}>
        <h2>Student Login</h2>
        <p className="tes-legend">Allow students with unpaid fees to log in</p>
        <div className="brs-options">
          <label>
            <input type="radio" name="allowed" checked={allowed} onChange={() => setAllowed(true)} />
            Enable
          </label>
          <label>
            <input type="radio" name="allowed" checked={!allowed} onChange={() => setAllowed(false)} />
            Disable
          </label>
        </div>
        <button className="brs-save" disabled={busy} type="submit">
          {busy ? "SAVING…" : "SAVE"}
        </button>
      </form>
      <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
        <i className="fa-solid fa-house" />
      </Link>
    </section>
  );
}
