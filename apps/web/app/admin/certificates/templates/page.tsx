"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";

type Template = { id: string; name: string; body: string; conduct: string; duesNote: string };

const blank = {
  id: "",
  name: "",
  body: "This is to certify that {name}. Conduct is {conduct}. {dues}",
  conduct: "excellent",
  duesNote: "All dues are cleared.",
};

export default function CertificateTemplatesPage() {
  const [rows, setRows] = useState<Template[]>([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
    try {
      const body = { name: form.name, body: form.body, conduct: form.conduct, duesNote: form.duesNote };
      if (form.id) await api(`/learning/certificate-templates/${form.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/learning/certificate-templates", { method: "POST", body: JSON.stringify(body) });
      setForm(blank);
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
      if (form.id === row.id) setForm(blank);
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
        <form className="vb-form aq-card ic-form" onSubmit={save}>
          <h2>{form.id ? "Edit Certificate" : "Add Certificate"}</h2>
          <label>
            <span className="vb-label">
              Name <i>*</i>
            </span>
            <input className={control} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label>
            <span className="vb-label">
              Conduct <i>*</i>
            </span>
            <input className={control} value={form.conduct} onChange={(event) => setForm({ ...form, conduct: event.target.value })} required />
          </label>
          <label>
            <span className="vb-label">
              Dues note <i>*</i>
            </span>
            <input className={control} value={form.duesNote} onChange={(event) => setForm({ ...form, duesNote: event.target.value })} required />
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
                            if (action === "edit") setForm(row);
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
