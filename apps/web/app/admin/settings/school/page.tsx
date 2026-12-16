"use client";

import { FormEvent, useEffect, useState } from "react";
import { Field, control } from "@/components/auth-card";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Preferences = {
  direction: string;
  sidebar: string;
  header: string;
  activeColor: string;
  language: string;
  studentRules: string;
  employeeRules: string;
  portalLoginUrl: string;
  androidAppUrl: string;
  iosAppUrl: string;
};
type Band = { grade: string; lower: number; upper: number; pass: boolean };
type Grading = { weakBelow: number; strongFrom: number; overallFailAt: number; subjectFailAt: number; failSubjectCount: number; bands: Band[] };

const languages = ["English", "Nepali", "Hindi", "Urdu", "Arabic", "Bengali", "Chinese", "French", "Spanish", "Xhosa"];

const headers = [
  { id: "dark", label: "Dark", bar: "#2b235a" },
  { id: "red", label: "Red", bar: "#e53935" },
  { id: "dark-green", label: "Dark Green", bar: "#26c6da" },
  { id: "green", label: "Green", bar: "#43a047" },
  { id: "blue", label: "Blue", bar: "#42a5f5" },
  { id: "white", label: "White", bar: "#ffffff" },
];

const activeSwatches = [
  { id: "red", hex: "#ef5350" },
  { id: "pink", hex: "#ec407a" },
  { id: "teal", hex: "#26c6da" },
  { id: "blue", hex: "#42a5f5" },
  { id: "amber", hex: "#ffb74d" },
  { id: "orange", hex: "#ff7043" },
  { id: "white", hex: "#f4f1ff" },
  { id: "indigo", hex: "#5e35b1" },
  { id: "magenta", hex: "#d81b60" },
  { id: "deep-orange", hex: "#ff5722" },
  { id: "green", hex: "#43a047" },
  { id: "purple", hex: "#7b1fa2" },
];

export default function SchoolSettingsPage() {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [grading, setGrading] = useState<Grading | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    Promise.all([api<Preferences>("/institute/preferences"), api<Grading>("/learning/settings")])
      .then(([theme, scale]) => {
        setPreferences(theme);
        setGrading(scale);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  function pick(partial: Partial<Preferences>) {
    setPreferences((current) => {
      if (!current) return current;
      const next = { ...current, ...partial };
      window.dispatchEvent(new CustomEvent("school-theme-preview", { detail: next }));
      return next;
    });
  }

  async function saveTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preferences) return;
    setError("");
    setPending(true);
    try {
      const saved = await api<Preferences>("/institute/preferences", { method: "PATCH", body: JSON.stringify(preferences) });
      setPreferences(saved);
      window.dispatchEvent(new Event("school-preferences"));
      setMessage("Theme settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setPending(false);
    }
  }

  async function resetTheme() {
    setError("");
    try {
      const saved = await api<Preferences>("/institute/preferences/reset", { method: "POST", body: "{}" });
      setPreferences(saved);
      window.dispatchEvent(new CustomEvent("school-theme-preview", { detail: saved }));
      window.dispatchEvent(new Event("school-preferences"));
      setMessage("Theme reset to default.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset");
    }
  }

  async function saveGrading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!grading) return;
    const data = new FormData(event.currentTarget);
    setError("");
    try {
      const saved = await api<Grading>("/learning/settings", {
        method: "PATCH",
        body: JSON.stringify({
          weakBelow: data.get("weakBelow"),
          strongFrom: data.get("strongFrom"),
          overallFailAt: data.get("overallFailAt"),
          subjectFailAt: data.get("subjectFailAt"),
          failSubjectCount: data.get("failSubjectCount"),
          bands: grading.bands,
        }),
      });
      setGrading(saved);
      setMessage("Grade scale saved. Report cards use this scale.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the grade scale");
    }
  }

  if (!preferences || !grading) {
    return (
      <PageChrome icon="fa-light fa-sliders" crumbs={[{ label: "Administration", href: "/admin/administration/setup" }, { label: "Admin Setup", href: "/admin/administration/setup" }, { label: "Theme & Language" }]}>
        <p className="text-sm text-[var(--esk-muted)]">{error || "Loading settings…"}</p>
      </PageChrome>
    );
  }

  return (
    <PageChrome icon="fa-light fa-sliders" crumbs={[{ label: "Administration", href: "/admin/administration/setup" }, { label: "Admin Setup", href: "/admin/administration/setup" }, { label: "Theme & Language" }]}>
      <form className="ts-page" onSubmit={saveTheme}>
        <header className="ts-hero">
          <h1>Theme Settings</h1>
          <p>Customize the look and feel of your portal.</p>
        </header>

        <section className="ts-section">
          <h2>
            <i className="fa-light fa-arrow-right-arrow-left" /> Theme placement
          </h2>
          <div className="ts-tiles">
            <button type="button" className={`ts-tile ${preferences.direction === "ltr" ? "on" : ""}`} onClick={() => pick({ direction: "ltr" })}>
              <span className="ts-mock ts-ltr" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <strong>LTR</strong>
            </button>
            <button type="button" className={`ts-tile ${preferences.direction === "rtl" ? "on" : ""}`} onClick={() => pick({ direction: "rtl" })}>
              <span className="ts-mock ts-rtl" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <strong>RTL</strong>
            </button>
          </div>
        </section>

        <section className="ts-section">
          <h2>
            <i className="fa-light fa-table-columns" /> Sidebar background
          </h2>
          <div className="ts-tiles">
            <button type="button" className={`ts-tile ${preferences.sidebar === "light" ? "on" : ""}`} onClick={() => pick({ sidebar: "light" })}>
              <span className="ts-mock ts-side-light" aria-hidden />
              <strong>Light</strong>
            </button>
            <button type="button" className={`ts-tile ${preferences.sidebar === "dark" ? "on" : ""}`} onClick={() => pick({ sidebar: "dark" })}>
              <span className="ts-mock ts-side-dark" aria-hidden />
              <strong>Dark</strong>
            </button>
          </div>
        </section>

        <section className="ts-section">
          <h2>
            <i className="fa-light fa-window-maximize" /> Header background
          </h2>
          <div className="ts-tiles ts-headers">
            {headers.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ts-tile ${preferences.header === item.id ? "on" : ""}`}
                onClick={() => pick({ header: item.id })}
              >
                <span className="ts-mock ts-header" style={{ ["--bar" as string]: item.bar }} aria-hidden />
                <strong>{item.label}</strong>
              </button>
            ))}
          </div>
        </section>

        <section className="ts-section">
          <h2>
            <i className="fa-light fa-circle" /> Active item background
          </h2>
          <div className="ts-swatches">
            {activeSwatches.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ts-swatch ${item.id === "white" ? "light" : ""} ${preferences.activeColor === item.id ? "on" : ""}`}
                style={{ background: item.hex }}
                aria-label={item.id}
                onClick={() => pick({ activeColor: item.id })}
              />
            ))}
          </div>
        </section>

        <section className="ts-section">
          <h2>
            <i className="fa-light fa-language" /> Language
          </h2>
          <select className="ts-lang" value={preferences.language} onChange={(event) => pick({ language: event.target.value })}>
            {languages.map((language) => (
              <option key={language}>{language}</option>
            ))}
          </select>
        </section>

        <section className="ts-section">
          <h2>
            <i className="fa-light fa-qrcode" /> Admission letter QR links
          </h2>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <Field label="Web portal URL">
              <input className={control} value={preferences.portalLoginUrl ?? ""} placeholder="https://sms.example.com/login" onChange={(event) => pick({ portalLoginUrl: event.target.value })} />
            </Field>
            <Field label="Android app URL">
              <input className={control} value={preferences.androidAppUrl ?? ""} placeholder="Optional download link" onChange={(event) => pick({ androidAppUrl: event.target.value })} />
            </Field>
            <Field label="iOS app URL">
              <input className={control} value={preferences.iosAppUrl ?? ""} placeholder="Optional download link" onChange={(event) => pick({ iosAppUrl: event.target.value })} />
            </Field>
          </div>
        </section>

        <div className="ts-actions">
          <button className="ts-save" disabled={pending} type="submit">
            <i className="fa-light fa-check" /> {pending ? "Saving…" : "Save Settings"}
          </button>
          <button className="ts-reset" type="button" onClick={() => void resetTheme()}>
            <i className="fa-light fa-arrows-rotate" /> Reset to Default
          </button>
        </div>
        {message ? <p className="ts-note ok">{message}</p> : null}
        {error ? <p className="ts-note err">{error}</p> : null}
      </form>

      <form className="esk-panel mt-6 max-w-3xl" onSubmit={saveGrading}>
        <h2>Marks grading</h2>
        <p className="dm-panel-sub">Used on report cards. Student and employee rules print on admission and job letters.</p>
        <div className="mt-3 overflow-hidden rounded-xl border border-[var(--esk-border)]">
          <table className="esk-table">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Lower</th>
                <th>Upper</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {grading.bands.map((band, index) => (
                <tr key={band.grade}>
                  <td>
                    <input
                      className={control}
                      value={band.grade}
                      onChange={(event) =>
                        setGrading({
                          ...grading,
                          bands: grading.bands.map((row, rowIndex) => (rowIndex === index ? { ...row, grade: event.target.value } : row)),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={control}
                      type="number"
                      value={band.lower}
                      onChange={(event) =>
                        setGrading({
                          ...grading,
                          bands: grading.bands.map((row, rowIndex) => (rowIndex === index ? { ...row, lower: Number(event.target.value) } : row)),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={control}
                      type="number"
                      value={band.upper}
                      onChange={(event) =>
                        setGrading({
                          ...grading,
                          bands: grading.bands.map((row, rowIndex) => (rowIndex === index ? { ...row, upper: Number(event.target.value) } : row)),
                        })
                      }
                    />
                  </td>
                  <td>
                    <select
                      className={control}
                      value={band.pass ? "PASS" : "FAIL"}
                      onChange={(event) =>
                        setGrading({
                          ...grading,
                          bands: grading.bands.map((row, rowIndex) => (rowIndex === index ? { ...row, pass: event.target.value === "PASS" } : row)),
                        })
                      }
                    >
                      <option>PASS</option>
                      <option>FAIL</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Field label="Weak below">
            <input className={control} name="weakBelow" type="number" defaultValue={grading.weakBelow} />
          </Field>
          <Field label="Strong from">
            <input className={control} name="strongFrom" type="number" defaultValue={grading.strongFrom} />
          </Field>
          <Field label="Overall fail at">
            <input className={control} name="overallFailAt" type="number" defaultValue={grading.overallFailAt} />
          </Field>
          <Field label="Subject fail at">
            <input className={control} name="subjectFailAt" type="number" defaultValue={grading.subjectFailAt} />
          </Field>
          <Field label="Fail if this many subjects fail">
            <input className={control} name="failSubjectCount" type="number" defaultValue={grading.failSubjectCount} />
          </Field>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Student rules">
            <textarea className={control} rows={4} value={preferences.studentRules} onChange={(event) => pick({ studentRules: event.target.value })} />
          </Field>
          <Field label="Employee rules">
            <textarea className={control} rows={4} value={preferences.employeeRules} onChange={(event) => pick({ employeeRules: event.target.value })} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="esk-btn-primary" type="submit">
            <i className="fa-light fa-check" /> Save grade scale
          </button>
          <button type="button" className="esk-btn-ghost" onClick={() => void api<Grading>("/learning/settings/reset", { method: "POST", body: "{}" }).then(setGrading)}>
            Reset grade scale
          </button>
        </div>
      </form>
    </PageChrome>
  );
}
