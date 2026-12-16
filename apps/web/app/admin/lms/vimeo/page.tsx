"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";

type Settings = {
  sameApiForAll: boolean;
  clientId: string | null;
  clientSecret: string | null;
  accessToken: string | null;
  uploadType: string;
};

const empty: Settings = {
  sameApiForAll: true,
  clientId: "",
  clientSecret: "",
  accessToken: "",
  uploadType: "direct",
};

export default function VimeoSettingsPage() {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Settings>("/learning/vimeo-settings")
      .then((row) =>
        setForm({
          sameApiForAll: row.sameApiForAll !== false,
          clientId: row.clientId ?? "",
          clientSecret: row.clientSecret ?? "",
          accessToken: row.accessToken ?? "",
          uploadType: row.uploadType === "form" ? "form" : "direct",
        }),
      )
      .catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.clientId?.trim() || !form.clientSecret?.trim() || !form.accessToken?.trim()) {
      setError("Vimeo Client, Secret, and Access are required.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    try {
      await api("/learning/vimeo-settings", {
        method: "PATCH",
        body: JSON.stringify({
          sameApiForAll: form.sameApiForAll,
          clientId: form.clientId.trim(),
          clientSecret: form.clientSecret.trim(),
          accessToken: form.accessToken.trim(),
          uploadType: form.uploadType,
        }),
      });
      setNote("Vimeo settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Vimeo settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page sec-page uc-page ac-page vs-page">
      <div className="aq-top">
        <h1>Vimeo Settings</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <span>Settings</span>
          <span>|</span>
          <strong>Vimeo Settings</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      {note ? <p className="vs-note">{note}</p> : null}
      <form className="aq-card ac-card os-card vs-card" onSubmit={(event) => void onSave(event)}>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <h2>Vimeo Settings</h2>
        <div className="aq-grid-2">
          <div className="ac-block">
            <span className="vb-label">Same API for all user</span>
            <div className="ac-yesno">
              <label>
                <input type="radio" name="sameApi" checked={form.sameApiForAll} onChange={() => setForm((current) => ({ ...current, sameApiForAll: true }))} />
                Yes
              </label>
              <label>
                <input type="radio" name="sameApi" checked={!form.sameApiForAll} onChange={() => setForm((current) => ({ ...current, sameApiForAll: false }))} />
                No
              </label>
            </div>
          </div>
          <label>
            <span className="vb-label">
              Vimeo Client <i>*</i>
            </span>
            <input className={control} value={form.clientId ?? ""} onChange={(event) => setForm((current) => ({ ...current, clientId: event.target.value }))} required />
          </label>
          <label>
            <span className="vb-label">
              Vimeo Secret <i>*</i>
            </span>
            <input className={control} value={form.clientSecret ?? ""} onChange={(event) => setForm((current) => ({ ...current, clientSecret: event.target.value }))} required />
          </label>
          <label>
            <span className="vb-label">
              Vimeo Access <i>*</i>
            </span>
            <input className={control} value={form.accessToken ?? ""} onChange={(event) => setForm((current) => ({ ...current, accessToken: event.target.value }))} required />
          </label>
        </div>
        <div className="ac-block">
          <span className="vb-label">Vimeo video upload type</span>
          <div className="ac-yesno">
            <label>
              <input type="radio" name="uploadType" checked={form.uploadType === "direct"} onChange={() => setForm((current) => ({ ...current, uploadType: "direct" }))} />
              Direct Upload
            </label>
            <label>
              <input type="radio" name="uploadType" checked={form.uploadType === "form"} onChange={() => setForm((current) => ({ ...current, uploadType: "form" }))} />
              Form List
            </label>
          </div>
        </div>
        <div className="vs-help">
          <p>
            <a href="https://developer.vimeo.com/apps" target="_blank" rel="noreferrer">
              Click Here to Get Vimeo Api Key
            </a>{" "}
            | Scopes need to allow public,private,edit,upload
          </p>
          <p>For Secure, Change Privacy to Hide From Vimeo</p>
          <p>Where can the video be embedded: Set Use Specific domains &amp; register your domain without http/https</p>
          <p>Direct upload is not allow for Vimeo basic plan</p>
        </div>
        <div className="ac-save">
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Update"}
          </button>
        </div>
      </form>
    </section>
  );
}
