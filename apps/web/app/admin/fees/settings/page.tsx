"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Settings = {
  invoicePrefix: string;
  receiptPrefix: string;
  refundPrefix: string;
  graceDays: number;
  allowPartial: boolean;
  requireDiscountApproval: boolean;
  lateFeeEnabled: boolean;
  notifyParents: boolean;
};

export default function FeeSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    api<Settings>("/fees/settings").then(setSettings).catch((err: Error) => setError(err.message));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    try {
      const saved = await api<Settings>("/fees/settings", {
        method: "PATCH",
        body: JSON.stringify({
          invoicePrefix: data.get("invoicePrefix"),
          receiptPrefix: data.get("receiptPrefix"),
          refundPrefix: data.get("refundPrefix"),
          graceDays: data.get("graceDays"),
          allowPartial: data.get("allowPartial") === "on",
          requireDiscountApproval: data.get("requireDiscountApproval") === "on",
          lateFeeEnabled: data.get("lateFeeEnabled") === "on",
          notifyParents: data.get("notifyParents") === "on",
        }),
      });
      setSettings(saved);
      setNote("Fee settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings");
    }
  }

  if (!settings) return <PageChrome icon="fa-light fa-gear" crumbs={[{ label: "Fee Configuration" }, { label: "Fee Settings" }]}><p>{error || "Loading…"}</p></PageChrome>;

  return (
    <PageChrome className="fm-page" icon="fa-light fa-gear" crumbs={[{ label: "Fee Configuration", href: "/admin/fees/settings" }, { label: "Fee Settings" }]}>
      <form className="fm-form" onSubmit={save}>
        <h3>Numbering and policy</h3>
        <p className="fm-hint">Currency and date format stay on Institute Profile. This school has no academic-year or section layer, so billing stays month-based.</p>
        <label>Invoice prefix<input name="invoicePrefix" defaultValue={settings.invoicePrefix} required /></label>
        <label>Receipt prefix<input name="receiptPrefix" defaultValue={settings.receiptPrefix} required /></label>
        <label>Refund prefix<input name="refundPrefix" defaultValue={settings.refundPrefix} required /></label>
        <label>Grace period (days)<input name="graceDays" type="number" min="0" defaultValue={settings.graceDays} /></label>
        <label className="fm-check"><input name="allowPartial" type="checkbox" defaultChecked={settings.allowPartial} /> Allow partial payments</label>
        <label className="fm-check"><input name="requireDiscountApproval" type="checkbox" defaultChecked={settings.requireDiscountApproval} /> Require discount approval</label>
        <label className="fm-check"><input name="lateFeeEnabled" type="checkbox" defaultChecked={settings.lateFeeEnabled} /> Enable late fee rules</label>
        <label className="fm-check"><input name="notifyParents" type="checkbox" defaultChecked={settings.notifyParents} /> Payment reminder notifications</label>
        {error ? <p className="fm-error">{error}</p> : null}
        {note ? <p className="fm-ok">{note}</p> : null}
        <button className="esk-btn-primary" type="submit">Save settings</button>
      </form>
    </PageChrome>
  );
}
