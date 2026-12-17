"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import {
  CONDUCT_GRADES,
  certificateNameError,
  conductError,
  conductGrade,
  duesNoteError,
} from "@/lib/certificate-fields";

type Template = { id: string; name: string; body: string; conduct: string; duesNote: string };

const blank = {
  id: "",
  name: "",
  body: "This is to certify that {name}. Conduct is {conduct}. {dues}",
  conduct: "Excellent",
  duesNote: "All dues are cleared.",
};

export default function CertificateTemplatesPage() {
  const [rows, setRows] = useState<Template[]>([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nameHint, setNameHint] = useState("");
  const [conductHint, setConductHint] = useState("");
  const [duesHint, setDuesHint] = useState("");

  async function load() {
    setRows(await api<Template[]>("/learning/certificate-templates"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const nameError = certificateNameError(form.name);
    const gradeError = conductError(form.conduct);
    const noteError = duesNoteError(form.duesNote);
    if (nameError || gradeError || noteError) {
      setNameHint(nameError);
      setConductHint(gradeError);
      setDuesHint(noteError);
      setError(nameError || gradeError || noteError);
      setBusy(false);
      return;
    }
    try {
      const body = { name: form.name.trim(), body: form.body, conduct: conductGrade(form.conduct), duesNote: form.duesNote.trim() };
      if (form.id) await api(`/learning/certificate-templates/${form.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/learning/certificate-templates", { method: "POST", body: JSON.stringify(body) });
      setForm(blank);
      setNameHint("");
      setConductHint("");
      setDuesHint("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the template.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Template) {
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/learning/certificate-templates/${row.id}`, { method: "DELETE" });
      if (form.id === row.id) {
        setForm(blank);
        setNameHint("");
        setConductHint("");
        setDuesHint("");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the template.");
    }
  }

  return (
    <section className="vb-page ic-page cert-templates">
      <div className="aq-top">
        <h1>Certificate</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>Certificate</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card ic-form" noValidate onSubmit={save}>
          <h2>{form.id ? "Edit Certificate" : "Add Certificate"}</h2>
          <label>
            <span className="vb-label">
              Name <i>*</i>
            </span>
            <input
              className={control}
              value={form.name}
              maxLength={80}
              placeholder="Character Certificate"
              title="Letters, spaces, hyphens, and apostrophes only"
              aria-invalid={nameHint ? true : undefined}
              onChange={(event) => {
                const name = event.target.value;
                setForm({ ...form, name });
                setNameHint(certificateNameError(name, false));
              }}
            />
            {nameHint ? <span className="aq-field-warn">{nameHint}</span> : null}
          </label>
          <label>
            <span className="vb-label">
              Conduct <i>*</i>
            </span>
            <select
              className={control}
              value={conductGrade(form.conduct)}
              aria-invalid={conductHint ? true : undefined}
              onChange={(event) => {
                setForm({ ...form, conduct: event.target.value });
                setConductHint(conductError(event.target.value));
              }}
            >
              <option value="">Select conduct</option>
              {CONDUCT_GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>
            {conductHint ? <span className="aq-field-warn">{conductHint}</span> : null}
          </label>
          <label>
            <span className="vb-label">
              Dues note <i>*</i>
            </span>
            <input
              className={control}
              value={form.duesNote}
              maxLength={160}
              placeholder="All dues are cleared."
              title="Write a short sentence"
              aria-invalid={duesHint ? true : undefined}
              onChange={(event) => {
                const duesNote = event.target.value;
                setForm({ ...form, duesNote });
                setDuesHint(duesNote.trim() ? duesNoteError(duesNote) : "");
              }}
            />
            {duesHint ? <span className="aq-field-warn">{duesHint}</span> : null}
          </label>
          <label>
            <span className="vb-label">
              Certificate text <i>*</i>
            </span>
            <textarea className={`${control} vb-textarea`} rows={6} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} required />
          </label>
          <p className="text-xs text-[var(--esk-muted)]">Use {"{name}"}, {"{father}"}, {"{className}"}, {"{date}"}, {"{conduct}"}, {"{dues}"}.</p>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Certificate"}
          </button>
        </form>
        <div className="vb-list aq-card ic-list sec-list sm-list">
          <div className="sm-list-head">
            <h2>Certificate List</h2>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> SL
                    </span>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Name
                    </span>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Conduct
                    </span>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Action
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4}>&nbsp;</td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={row.id}>
                      <td>{index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.conduct}</td>
                      <td>
                        <select
                          className="vb-select"
                          defaultValue=""
                          onChange={(event) => {
                            const action = event.target.value;
                            event.currentTarget.value = "";
                            if (action === "edit") {
                              setForm({ ...row, conduct: conductGrade(row.conduct) || row.conduct });
                              setNameHint(certificateNameError(row.name, false));
                              setConductHint(conductError(row.conduct));
                              setDuesHint(duesNoteError(row.duesNote, false));
                            }
                            if (action === "delete") void remove(row);
                          }}
                        >
                          <option value="" disabled>
                            Select
                          </option>
                          <option value="edit">Edit</option>
                          <option value="delete">Delete</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {rows.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
