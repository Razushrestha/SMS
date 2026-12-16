"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { emptyInvoicePrint, invoiceCopyFields, invoiceSignatureFields, type InvoicePrint } from "@/lib/invoice-print";

export default function FeesInvoiceSettingsPage() {
  const [form, setForm] = useState<InvoicePrint>(emptyInvoicePrint);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<InvoicePrint>("/fees/invoice-print")
      .then((row) => setForm({ ...emptyInvoicePrint, ...row }))
      .catch((err: Error) => setError(err.message));
  }, []);

  function pick<K extends keyof InvoicePrint>(key: K, value: InvoicePrint[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setNote("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    try {
      const saved = await api<InvoicePrint>("/fees/invoice-print", { method: "PATCH", body: JSON.stringify(form) });
      setForm({ ...emptyInvoicePrint, ...saved });
      setNote("Fees invoice settings updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page gid-page fis-page">
      <div className="aq-top">
        <h1>Fees invoice Settings</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Bulk Print</span>
          <span>|</span>
          <strong>Fees invoice Settings</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      {note ? <p className="fis-ok">{note}</p> : null}
      <form className="aq-card gc-card os-card gid-card fis-card" onSubmit={onSave}>
        <h2>Fees invoice Settings</h2>
        <div className="fis-row">
          <fieldset className="fis-inline">
            <legend>Invoice Type</legend>
            <label>
              <input type="radio" name="invoiceType" checked={form.invoiceType === "invoice"} onChange={() => pick("invoiceType", "invoice")} /> Invoice
            </label>
            <label>
              <input type="radio" name="invoiceType" checked={form.invoiceType === "slip"} onChange={() => pick("invoiceType", "slip")} /> Slip
            </label>
          </fieldset>
          <fieldset className="fis-inline">
            <legend>Showing Page (Part)</legend>
            <label>
              <input type="checkbox" checked={form.showParent} onChange={(event) => pick("showParent", event.target.checked)} /> Parent/Student
            </label>
            <label>
              <input type="checkbox" checked={form.showCashier} onChange={(event) => pick("showCashier", event.target.checked)} /> Casier
            </label>
            <label>
              <input type="checkbox" checked={form.showOffice} onChange={(event) => pick("showOffice", event.target.checked)} /> Office
            </label>
          </fieldset>
        </div>

        {invoiceSignatureFields.map((field) => (
          <div className="fis-sign" key={field.text}>
            <label>
              <span className="vb-label">Signature</span>
              <input className={control} value={form[field.text]} onChange={(event) => pick(field.text, event.target.value)} />
            </label>
            <fieldset className="fis-inline">
              <legend>Is Showing Signature</legend>
              <label>
                <input type="radio" name={field.show} checked={form[field.show]} onChange={() => pick(field.show, true)} /> Yes
              </label>
              <label>
                <input type="radio" name={field.show} checked={!form[field.show]} onChange={() => pick(field.show, false)} /> No
              </label>
            </fieldset>
          </div>
        ))}

        <div className="fis-copies">
          {invoiceCopyFields.map((field) => (
            <label key={field.key}>
              <span className="vb-label">Copy For</span>
              <input className={control} value={form[field.key]} onChange={(event) => pick(field.key, event.target.value)} />
            </label>
          ))}
        </div>

        <button className="esk-btn-primary fis-update" type="submit" disabled={busy}>
          <i className="fa-solid fa-check" /> {busy ? "Updating…" : "Update"}
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>
    </section>
  );
}
