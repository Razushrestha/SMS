"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Method = { id: string; code: string; name: string; instructions: string; active: boolean };

export default function PaymentMethodsPage() {
  const [rows, setRows] = useState<Method[]>([]);
  const [editing, setEditing] = useState<Method | null>(null);
  const [error, setError] = useState("");

  async function load() {
    setRows(await api<Method[]>("/fees/methods"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    setError("");
    try {
      const payload = { ...body, active: (body as { active?: string }).active === "on" };
      if (editing) await api(`/fees/methods/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await api("/fees/methods", { method: "POST", body: JSON.stringify(payload) });
      setEditing(null);
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the method");
    }
  }

  return (
    <PageChrome className="fm-page" icon="fa-light fa-building-columns" crumbs={[{ label: "Fee Configuration", href: "/admin/fees/methods" }, { label: "Payment Methods" }]}>
      <div className="fm-split">
        <form className="fm-form" onSubmit={save}>
          <h3>{editing ? "Edit method" : "Add method"}</h3>
          <label>Code<input name="code" defaultValue={editing?.code ?? ""} required /></label>
          <label>Name<input name="name" defaultValue={editing?.name ?? ""} required /></label>
          <label>Instructions<input name="instructions" defaultValue={editing?.instructions ?? ""} /></label>
          <label className="fm-check"><input name="active" type="checkbox" defaultChecked={editing?.active ?? true} /> Active</label>
          {error ? <p className="fm-error">{error}</p> : null}
          <button className="esk-btn-primary" type="submit">Save</button>
        </form>
        <section className="fm-table">
          <table>
            <thead><tr><th>Name</th><th>Code</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.code}</td>
                  <td>{row.active ? "Active" : "Inactive"}</td>
                  <td><button type="button" onClick={() => setEditing(row)}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </PageChrome>
  );
}
