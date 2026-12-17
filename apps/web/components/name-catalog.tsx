"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Row = { id: string; name: string; description?: string | null };

export function NameCatalog({
  topic,
  title,
  path,
  withDescription = false,
  nameLabel = "Name",
}: {
  topic: string;
  title: string;
  path: string;
  withDescription?: boolean;
  nameLabel?: string;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [quick, setQuick] = useState("");

  async function load() {
    setRows(await api<Row[]>(path));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [path]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return needle ? rows.filter((row) => `${row.name} ${row.description ?? ""}`.toLowerCase().includes(needle)) : rows;
  }, [rows, quick]);

  function reset() {
    setEditing(null);
    setName("");
    setDescription("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const titleText = name.trim();
    if (!titleText) {
      setError(`${nameLabel} is required.`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: titleText, description: description.trim() });
      if (editing) await api(`${path}/${editing.id}`, { method: "PATCH", body });
      else await api(path, { method: "POST", body });
      await load();
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Row) {
    if (!confirm(`Delete ${row.name}?`)) return;
    try {
      await api(`${path}/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    }
  }

  return (
    <StudentChrome topic={topic} title={title} error={error}>
      <div className="vb-layout">
        <form className="ls-side print:hidden" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card">
            <h2>{editing ? `Edit ${title}` : `Add ${title}`}</h2>
            <label>
              <span className="vb-label">
                {nameLabel} <i>*</i>
              </span>
              <input className={control} value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            {withDescription ? (
              <label>
                <span className="vb-label">Description</span>
                <textarea className={`${control} vb-textarea`} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
              </label>
            ) : null}
          </div>
          <div className="aq-card ls-save-card">
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
        <div className="aq-card vb-list">
          <label className="aq-quick">
            <input className={control} value={quick} placeholder="SEARCH" onChange={(event) => setQuick(event.target.value)} />
          </label>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>{nameLabel}</th>
                  {withDescription ? <th>Description</th> : null}
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={withDescription ? 4 : 3}>No Data Available in Table</td>
                  </tr>
                ) : (
                  filtered.map((row, index) => (
                    <tr key={row.id}>
                      <td>{index + 1}</td>
                      <td>{row.name}</td>
                      {withDescription ? <td>{row.description || "—"}</td> : null}
                      <td>
                        <button className="esk-btn-ghost" type="button" onClick={() => { setEditing(row); setName(row.name); setDescription(row.description ?? ""); }}>
                          Edit
                        </button>
                        <button className="esk-btn-ghost" type="button" onClick={() => void remove(row)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </StudentChrome>
  );
}
