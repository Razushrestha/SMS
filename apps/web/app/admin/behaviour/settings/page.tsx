"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { defaultBehaviourSettings as defaults, type BehaviourSettings } from "@/lib/behaviour";

export default function BehaviourSettingsPage() {
  const [form, setForm] = useState<BehaviourSettings>(defaults);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"comment" | "view" | null>(null);

  useEffect(() => {
    api<BehaviourSettings>("/behaviour/settings")
      .then((row) => setForm({ ...defaults, ...row }))
      .catch((err: Error) => setError(err.message));
  }, []);

  function pick<K extends keyof BehaviourSettings>(key: K, value: BehaviourSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setNote("");
  }

  async function save(event: FormEvent, kind: "comment" | "view") {
    event.preventDefault();
    setBusy(kind);
    setError("");
    setNote("");
    try {
      const body =
        kind === "comment"
          ? { studentComment: form.studentComment, parentComment: form.parentComment }
          : { studentView: form.studentView, parentView: form.parentView };
      const saved = await api<BehaviourSettings>("/behaviour/settings", { method: "PATCH", body: JSON.stringify(body) });
      setForm({ ...defaults, ...saved });
      setNote(kind === "comment" ? "Incident comment setting saved." : "Incident view setting saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save setting.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="vb-page inc-page brs-page">
      <div className="aq-top print:hidden">
        <h1>Setting</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Behaviour Records</span>
          <span>|</span>
          <strong>Setting</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      {note ? <p className="brs-ok print:hidden">{note}</p> : null}

      <div className="brs-grid">
        <form className="aq-card brs-card" onSubmit={(event) => save(event, "comment")}>
          <h2>Incident Comment Setting</h2>
          <p className="brs-legend">Comment Option</p>
          <div className="brs-options">
            <label>
              <input type="checkbox" checked={form.studentComment} onChange={(event) => pick("studentComment", event.target.checked)} />
              Student Comment
            </label>
            <label>
              <input type="checkbox" checked={form.parentComment} onChange={(event) => pick("parentComment", event.target.checked)} />
              Parent Comment
            </label>
          </div>
          <button className="brs-save" disabled={busy !== null} type="submit">
            {busy === "comment" ? "SAVING…" : "SAVE"}
          </button>
        </form>

        <form className="aq-card brs-card" onSubmit={(event) => save(event, "view")}>
          <h2>Incident View Setting</h2>
          <p className="brs-legend">View Option</p>
          <div className="brs-options">
            <label>
              <input type="checkbox" checked={form.studentView} onChange={(event) => pick("studentView", event.target.checked)} />
              Student View
            </label>
            <label>
              <input type="checkbox" checked={form.parentView} onChange={(event) => pick("parentView", event.target.checked)} />
              Parent View
            </label>
          </div>
          <button className="brs-save" disabled={busy !== null} type="submit">
            {busy === "view" ? "SAVING…" : "SAVE"}
          </button>
        </form>
      </div>
      <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
        <i className="fa-solid fa-house" />
      </Link>
    </section>
  );
}
