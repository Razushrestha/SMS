"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Category = { id: string; name: string; description: string; kind: string; defaultAmount: string; active: boolean; classIds: string[] };
type ClassRow = { id: string; name: string };

export default function FeeCategoriesPage() {
  const [rows, setRows] = useState<Category[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [editing, setEditing] = useState<Category | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const [list, classList] = await Promise.all([api<Category[]>("/fees/categories"), api<ClassRow[]>("/classes")]);
    setRows(list);
    setClasses(classList);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    try {
      const body = {
        name: data.get("name"),
        description: data.get("description"),
        kind: data.get("kind"),
        defaultAmount: data.get("defaultAmount"),
        active: data.get("active") === "on",
        classIds: data.getAll("classIds"),
      };
      if (editing) await api(`/fees/categories/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/fees/categories", { method: "POST", body: JSON.stringify(body) });
      setEditing(null);
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the category");
    }
  }

  return (
    <PageChrome className="fm-page" icon="fa-light fa-tags" crumbs={[{ label: "Fee Configuration", href: "/admin/fees/categories" }, { label: "Fee Categories" }]}>
      <div className="fm-split">
        <form className="fm-form" onSubmit={save}>
          <h3>{editing ? "Edit category" : "Add category"}</h3>
          <label>Name<input name="name" defaultValue={editing?.name ?? ""} required /></label>
          <label>Description<input name="description" defaultValue={editing?.description ?? ""} /></label>
          <label>Fee type
            <select name="kind" defaultValue={editing?.kind ?? "recurring"}>
              <option value="recurring">Recurring</option>
              <option value="one_time">One-time</option>
            </select>
          </label>
          <label>Default amount<input name="defaultAmount" type="number" min="0" step="0.01" defaultValue={editing?.defaultAmount ?? "0"} /></label>
          <label className="fm-check"><input name="active" type="checkbox" defaultChecked={editing?.active ?? true} /> Active</label>
          <fieldset>
            <legend>Applicable classes</legend>
            {classes.map((item) => (
              <label key={item.id} className="fm-check">
                <input type="checkbox" name="classIds" value={item.id} defaultChecked={editing?.classIds.includes(item.id)} /> {item.name}
              </label>
            ))}
          </fieldset>
          {error ? <p className="fm-error">{error}</p> : null}
          <button className="esk-btn-primary" type="submit">Save</button>
        </form>
        <section className="fm-table">
          <table>
            <thead><tr><th>Name</th><th>Type</th><th>Default</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.kind}</td>
                  <td>{row.defaultAmount}</td>
                  <td>{row.active ? "Active" : "Inactive"}</td>
                  <td>
                    <button type="button" onClick={() => setEditing(row)}>Edit</button>
                    <button type="button" className="danger" onClick={() => api(`/fees/categories/${row.id}`, { method: "DELETE" }).then(load).catch((err: Error) => setError(err.message))}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </PageChrome>
  );
}
