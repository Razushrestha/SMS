"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Card = {
  id: string;
  name: string;
  registrationNo: string;
  classId: string;
  className: string;
  admissionDate: string;
  admissionLabel: string;
  photoUrl: string | null;
  barcodeDataUrl: string | null;
  qrDataUrl: string | null;
};

type Settings = {
  style: "default" | "1" | "2" | "3" | "4";
  showBarcode: boolean;
  showQr: boolean;
  showPhoto: boolean;
};

const styles = [
  { id: "default", label: "Default", icon: "fa-light fa-id-card" },
  { id: "1", label: "Style 1", icon: "fa-light fa-image" },
  { id: "2", label: "Style 2", icon: "fa-light fa-image" },
  { id: "3", label: "Style 3", icon: "fa-light fa-image" },
  { id: "4", label: "Style 4", icon: "fa-light fa-image" },
] as const;

export default function StudentCardsPage() {
  const [cards, setCards] = useState<Card[]>([]);
  const [settings, setSettings] = useState<Settings>({ style: "default", showBarcode: true, showQr: true, showPhoto: true });
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ settings: Settings; cards: Card[] }>("/students/id-cards");
    setSettings({
      style: data.settings.style,
      showBarcode: data.settings.showBarcode,
      showQr: data.settings.showQr,
      showPhoto: data.settings.showPhoto,
    });
    setCards(data.cards);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return cards;
    return cards.filter(
      (card) =>
        card.name.toLowerCase().includes(text) ||
        card.registrationNo.toLowerCase().includes(text) ||
        card.className.toLowerCase().includes(text),
    );
  }, [cards, query]);

  async function saveSettings(partial: Partial<Settings>) {
    const next = { ...settings, ...partial };
    setSettings(next);
    try {
      const saved = await api<Settings>("/students/id-cards/settings", {
        method: "PATCH",
        body: JSON.stringify(next),
      });
      setSettings({
        style: saved.style,
        showBarcode: saved.showBarcode,
        showQr: saved.showQr,
        showPhoto: saved.showPhoto,
      });
      if (partial.showBarcode !== undefined || partial.showQr !== undefined || partial.showPhoto !== undefined) {
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save card settings");
    }
  }

  async function printCards() {
    setError("");
    try {
      await api("/students/id-cards/print", {
        method: "POST",
        body: JSON.stringify({ style: settings.style, cardCount: visible.length }),
      });
    } catch {
      /* still print even if the log fails */
    }
    window.print();
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearchOpen(false);
  }

  return (
    <PageChrome
      icon="fa-solid fa-graduation-cap"
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: "ID Cards" }]}
      actions={
        <Link className="sid-back print:hidden" href="/admin/students">
          ← Back
        </Link>
      }
    >
      {error ? <p className="al-error print:hidden">{error}</p> : null}

      <div className="sid-toolbar print:hidden">
        <div className="sid-styles">
          {styles.map((item) => (
            <button
              key={item.id}
              type="button"
              className={settings.style === item.id ? "on" : ""}
              onClick={() => void saveSettings({ style: item.id })}
            >
              <i className={item.icon} /> {item.label}
            </button>
          ))}
        </div>
        <div className="sid-tools">
          <button type="button" onClick={() => { setSearchOpen((open) => !open); setCustomizeOpen(false); }}>
            <i className="fa-light fa-magnifying-glass" /> Search
          </button>
          <button type="button" onClick={() => void printCards()}>
            <i className="fa-light fa-print" /> Print
          </button>
          <button type="button" onClick={() => { setCustomizeOpen((open) => !open); setSearchOpen(false); }}>
            <i className="fa-light fa-sliders" /> Customize
          </button>
        </div>
      </div>

      {searchOpen ? (
        <form className="sid-panel print:hidden" onSubmit={onSearch}>
          <input
            autoFocus
            value={query}
            placeholder="Search by name, ID, or class"
            onChange={(event) => setQuery(event.target.value)}
          />
        </form>
      ) : null}

      {customizeOpen ? (
        <div className="sid-panel print:hidden">
          <label><input type="checkbox" checked={settings.showPhoto} onChange={(event) => void saveSettings({ showPhoto: event.target.checked })} /> Show photo</label>
          <label><input type="checkbox" checked={settings.showBarcode} onChange={(event) => void saveSettings({ showBarcode: event.target.checked })} /> Show barcode</label>
          <label><input type="checkbox" checked={settings.showQr} onChange={(event) => void saveSettings({ showQr: event.target.checked })} /> Show QR code</label>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <p className="mb-3 text-sm text-[var(--esk-muted)] print:hidden">No active students match this search.</p>
      ) : null}

      <div className="sid-grid">
        {visible.map((card) => (
          <article key={card.id} className={`sid-card sid-${settings.style}`}>
            <div className="sid-photo">
              {settings.showPhoto && card.photoUrl ? (
                <img src={card.photoUrl} alt="" />
              ) : (
                <span className="sid-avatar"><i className="fa-solid fa-user" /></span>
              )}
            </div>
            {settings.showBarcode && card.barcodeDataUrl ? (
              <img className="sid-barcode" src={card.barcodeDataUrl} alt="" />
            ) : null}
            <h2>{card.name}</h2>
            <div className="sid-foot">
              <div>
                <p className="sid-role"><i className="fa-solid fa-graduation-cap" /> Student</p>
                <p>ID → <strong>{card.registrationNo}</strong></p>
                <p>Class → <strong>{card.className}</strong></p>
                <p>DOA → <strong>{card.admissionLabel}</strong></p>
              </div>
              {settings.showQr && card.qrDataUrl ? <img className="sid-qr" src={card.qrDataUrl} alt="" /> : null}
            </div>
          </article>
        ))}
      </div>
    </PageChrome>
  );
}
