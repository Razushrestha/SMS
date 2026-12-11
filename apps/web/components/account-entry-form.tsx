"use client";

import { FormEvent, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function AccountEntryForm({
  kind,
}: {
  kind: "income" | "expense";
}) {
  const title = kind === "income" ? "Add Income" : "Add Expense";
  const initial = useMemo(today, []);
  const [date, setDate] = useState(initial);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNote("");
    setBusy(true);
    try {
      await api(`/statement/${kind}`, {
        method: "POST",
        body: JSON.stringify({ date, description, amount }),
      });
      setDescription("");
      setAmount("");
      setDate(today());
      setNote(`${kind === "income" ? "Income" : "Expense"} posted to the account statement.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not add ${kind}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageChrome className="acc-entry-page" icon="fa-light fa-folder" crumbs={[{ label: "Accounts", href: "/admin/accounts" }, { label: title }]}>
      <form className="acc-entry-card" onSubmit={save}>
        <header>
          <span className="acc-entry-icon"><i className="fa-solid fa-plus" /></span>
          <h2>{title}</h2>
        </header>
        <p className="acc-entry-hint"><em>*</em> Required fields</p>
        <label>
          <span>Date <em>*</em></span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
        </label>
        <label>
          <span>Description <em>*</em></span>
          <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={`${kind === "income" ? "Income" : "Expense"} Description`} required />
        </label>
        <label>
          <span>Amount <em>*</em></span>
          <input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={`${kind === "income" ? "Income" : "Expense"} Amount`} required />
        </label>
        {error ? <p className="acc-entry-error">{error}</p> : null}
        {note ? <p className="acc-entry-ok">{note}</p> : null}
        <button className="esk-btn-primary" type="submit" disabled={busy}>
          <i className="fa-solid fa-plus" /> {title}
        </button>
      </form>
    </PageChrome>
  );
}
