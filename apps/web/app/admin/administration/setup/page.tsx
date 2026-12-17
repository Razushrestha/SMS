"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { labelSaveError } from "@/lib/person-name";

type Setup = {
  id: string;
  type: SetupType;
  name: string;
  description: string | null;
};

type SetupType = "Purpose" | "Complaint Type" | "Source" | "Reference";

const TYPES: SetupType[] = ["Purpose", "Complaint Type", "Source", "Reference"];
const LIST_ORDER: SetupType[] = ["Complaint Type", "Source", "Reference", "Purpose"];

const emptyForm = { type: "" as "" | SetupType, name: "", description: "" };

export default function AdminSetupPage() {
  const [rows, setRows] = useState<Setup[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Setup | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nameHint, setNameHint] = useState("");
  const [descriptionHint, setDescriptionHint] = useState("");
  const [typeOpen, setTypeOpen] = useState(false);
  const [typeSearch, setTypeSearch] = useState("");
  const [collapsed, setCollapsed] = useState<SetupType[]>([]);
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    setRows(await api<Setup[]>("/office/admin-setup"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const typeOptions = useMemo(() => {
    const needle = typeSearch.trim().toLowerCase();
    return TYPES.filter((type) => type.toLowerCase().includes(needle));
  }, [typeSearch]);

  function pick<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!form.type) {
      setError("Type is required.");
      return;
    }
    const nameError = labelSaveError(form.name, true, "Name");
    const descriptionError = labelSaveError(form.description, false, "Description");
    if (nameError || descriptionError) {
      setNameHint(nameError);
      setDescriptionHint(descriptionError);
      setError(nameError || descriptionError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (editing) await api(`/office/admin-setup/${editing.id}`, { method: "PATCH", body: JSON.stringify(form) });
      else await api("/office/admin-setup", { method: "POST", body: JSON.stringify(form) });
      await load();
      setEditing(null);
      setNameHint("");
      setDescriptionHint("");
      setForm(emptyForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the setup.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Setup) {
    setEditing(row);
    setNameHint(labelSaveError(row.name, true, "Name"));
    setDescriptionHint(labelSaveError(row.description ?? "", false, "Description"));
    setForm({ type: row.type, name: row.name, description: row.description ?? "" });
    setMenuId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteItem(row: Setup) {
    setMenuId(null);
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/office/admin-setup/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) {
        setEditing(null);
        setNameHint("");
        setDescriptionHint("");
        setForm(emptyForm);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the setup.");
    }
  }

  function toggleGroup(type: SetupType) {
    setCollapsed((current) => (current.includes(type) ? current.filter((item) => item !== type) : [...current, type]));
  }

  return (
    <section className="vb-page">
      <div className="aq-top">
        <h1>Admin Setup</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>Admin Setup</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" noValidate onSubmit={onSave}>
          <h2>{editing ? "Edit Admin Setup" : "Add Admin Setup"}</h2>
          <label>
            <span className="vb-label">Type <i>*</i></span>
            <div className="as-search">
              <button
                className={`${control} as-search-btn`}
                type="button"
                onClick={() => setTypeOpen((open) => !open)}
              >
                <span>{form.type || "Type *"}</span>
                <i className={`fa-solid fa-chevron-${typeOpen ? "up" : "down"}`} />
              </button>
              {typeOpen ? (
                <div className="as-search-panel">
                  <input
                    value={typeSearch}
                    onChange={(event) => setTypeSearch(event.target.value)}
                    placeholder="Search..."
                    autoFocus
                  />
                  {typeOptions.map((type) => (
                    <button
                      key={type}
                      className={form.type === type ? "is-on" : undefined}
                      type="button"
                      onClick={() => {
                        pick("type", type);
                        setTypeOpen(false);
                        setTypeSearch("");
                      }}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </label>
          <label>
            <span className="vb-label">Name <i>*</i></span>
            <input
              className={control}
              value={form.name}
              maxLength={80}
              placeholder="Admission enquiry"
              title="Meaningful letters only"
              aria-invalid={nameHint ? true : undefined}
              onChange={(event) => {
                const name = event.target.value;
                pick("name", name);
                setNameHint(labelSaveError(name, false, "Name"));
              }}
            />
            {nameHint ? <span className="aq-field-warn">{nameHint}</span> : null}
          </label>
          <label>
            <span className="vb-label">Description</span>
            <textarea
              className={`${control} vb-textarea`}
              value={form.description}
              maxLength={200}
              rows={4}
              placeholder="Optional short note"
              aria-invalid={descriptionHint ? true : undefined}
              onChange={(event) => {
                const description = event.target.value;
                pick("description", description);
                setDescriptionHint(labelSaveError(description, false, "Description"));
              }}
            />
            {descriptionHint ? <span className="aq-field-warn">{descriptionHint}</span> : null}
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Setup"}
          </button>
        </form>

        <div className="vb-list aq-card">
          <h2>Admin Setup List</h2>
          <div className="as-groups">
            {LIST_ORDER.map((type) => {
              const items = rows.filter((row) => row.type === type);
              const open = !collapsed.includes(type);
              return (
                <section key={type}>
                  <button className="as-bar" type="button" onClick={() => toggleGroup(type)}>
                    <i className={`fa-${open ? "regular" : "solid"} fa-circle`} />
                    <span>{type}</span>
                    <i className={`fa-solid fa-${open ? "minus" : "plus"}`} />
                  </button>
                  {open ? (
                    <div className="as-pills">
                      {items.map((item) => (
                        <div className="as-pill" key={item.id}>
                          <button type="button" onClick={() => setMenuId((id) => (id === item.id ? null : item.id))}>
                            {item.name}
                          </button>
                          {menuId === item.id ? (
                            <div className="as-menu">
                              <button type="button" onClick={() => editItem(item)}>
                                Edit
                              </button>
                              <button type="button" onClick={() => void deleteItem(item)}>
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
