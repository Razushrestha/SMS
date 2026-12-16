"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Head = { id: string; serial?: number; name: string; type: "income" | "expense" };

const HEAD_NAME_LETTERS_ERROR = "Head name must contain letters.";
const HEAD_NAME_LENGTH_ERROR = "Head name must be 3 to 80 characters.";

function hasLetter(value: string) {
  for (const ch of value) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) return true;
    if (cp >= 0xc0 && cp <= 0x24f) return true;
    if (cp >= 0x900 && cp <= 0x97f) return true;
  }
  return false;
}

function headNameError(value: string) {
  const name = value.trim();
  if (!name) return "";
  if (name.length < 3 || name.length > 80) return HEAD_NAME_LENGTH_ERROR;
  if (/^\d+$/.test(name.replace(/\s/g, "")) || !hasLetter(name)) return HEAD_NAME_LETTERS_ERROR;
  return "";
}

export default function AccountsPage() {
  const [heads, setHeads] = useState<Head[]>([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Head | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState("");

  async function load() {
    setHeads(await api<Head[]>("/account-heads"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  function startEdit(head: Head) {
    setEditing(head);
    setName(head.name);
    setType(head.type);
    setError("");
  }

  function resetForm() {
    setEditing(null);
    setName("");
    setType("");
  }

  async function saveHead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const nameIssue = headNameError(name);
    if (nameIssue) {
      setError(nameIssue);
      return;
    }
    try {
      if (editing) {
        await api(`/account-heads/${editing.id}`, { method: "PATCH", body: JSON.stringify({ name, type }) });
      } else {
        await api("/account-heads", { method: "POST", body: JSON.stringify({ name, type }) });
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the head");
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this account head?")) return;
    setError("");
    try {
      await api(`/account-heads/${id}`, { method: "DELETE" });
      if (editing?.id === id) resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the head");
    }
  }

  return (
    <PageChrome className="coa-page" icon="fa-light fa-folder" crumbs={[{ label: "Accounts", href: "/admin/accounts" }, { label: "Chart of Accounts" }]}>
      <div className="coa-layout">
        <form className="coa-form" onSubmit={saveHead}>
          <h2><i className="fa-light fa-plus" /> {editing ? "Edit Account Head" : "Add Account Head"}</h2>
          <label>
            <span>Head name <em>*</em></span>
            <input
              value={name}
              type="text"
              inputMode="text"
              autoComplete="off"
              onChange={(event) => {
                const next = event.target.value;
                setName(next);
                const issue = headNameError(next);
                if (issue) setError(issue);
                else if (error === HEAD_NAME_LETTERS_ERROR || error === HEAD_NAME_LENGTH_ERROR) setError("");
              }}
              placeholder="e.g. Electricity Bill"
              minLength={3}
              maxLength={80}
              required
            />
          </label>
          <label>
            <span>Head type <em>*</em></span>
            <select value={type} onChange={(event) => setType(event.target.value)} required>
              <option value="">-- Select type --</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          {error ? <p className="coa-error">{error}</p> : null}
          <div className="coa-form-actions">
            <button className="esk-btn-primary" type="submit" disabled={Boolean(headNameError(name))}>
              <i className="fa-light fa-floppy-disk" /> {editing ? "Update Head" : "Save Head"}
            </button>
            {editing ? (
              <button className="esk-btn-ghost" type="button" onClick={resetForm}>Cancel</button>
            ) : null}
          </div>
        </form>

        <div className="coa-table-card">
          <table className="coa-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name of head</th>
                <th>Type</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {heads.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    <div className="coa-empty">
                      <i className="fa-light fa-wallet" />
                      <p>No account heads found.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                heads.map((head) => (
                  <tr key={head.id}>
                    <td>{head.serial ?? "—"}</td>
                    <td>{head.name}</td>
                    <td className="capitalize">{head.type}</td>
                    <td>
                      <button type="button" title="Edit" onClick={() => startEdit(head)}><i className="fa-light fa-pen" /></button>
                      <button type="button" className="danger" title="Delete" onClick={() => void remove(head.id)}><i className="fa-light fa-trash" /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PageChrome>
  );
}
