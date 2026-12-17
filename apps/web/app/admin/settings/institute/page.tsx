"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { PhoneInput } from "@/components/phone-input";
import { api, type Institute } from "@/lib/api";

const countries = [
  "Nepal",
  "India",
  "Bangladesh",
  "Bhutan",
  "Pakistan",
  "Sri Lanka",
  "China",
  "United Arab Emirates",
  "Saudi Arabia",
  "Qatar",
  "United Kingdom",
  "United States",
  "Australia",
  "Canada",
  "Malaysia",
  "Singapore",
  "Japan",
  "South Korea",
  "Germany",
  "France",
  "Italy",
  "Spain",
  "Other",
];

export default function InstitutePage() {
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<{ institute: Institute }>("/institute")
      .then((data) => {
        setInstitute(data.institute);
        setPreview(data.institute.logoUrl);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  function onPickLogo(file: File | undefined) {
    if (!file) return;
    setError("");
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setError("Logo must be a JPG or PNG");
      return;
    }
    if (file.size > 500 * 1024) {
      setError("Logo must be 500 KB or smaller");
      return;
    }
    setRemoveLogo(false);
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("logo");
    const body = Object.fromEntries(data.entries()) as Record<string, unknown>;
    delete body.logo;
    try {
      if (removeLogo) body.logoUrl = null;
      else if (file instanceof File && file.size > 0) {
        if (file.type !== "image/png" && file.type !== "image/jpeg") throw new Error("Logo must be a JPG or PNG");
        if (file.size > 500 * 1024) throw new Error("Logo must be 500 KB or smaller");
        body.logoUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not read the logo"));
          reader.readAsDataURL(file);
        });
      }
      const saved = await api<{ institute: Institute }>("/institute", {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setInstitute(saved.institute);
      setPreview(saved.institute.logoUrl);
      setRemoveLogo(false);
      if (fileRef.current) fileRef.current.value = "";
      setMessage("Institute profile saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  if (!institute) {
    return (
      <PageChrome
        icon="fa-light fa-building-columns"
        crumbs={[{ label: "Administration", href: "/admin/administration/setup" }, { label: "Admin Setup", href: "/admin/administration/setup" }, { label: "Institute Profile" }]}
      >
        <p className="text-sm text-[var(--esk-muted)]">{error || "Loading profile…"}</p>
      </PageChrome>
    );
  }

  const countryOptions = countries.includes(institute.country) ? countries : [institute.country, ...countries];

  return (
    <PageChrome
      icon="fa-light fa-building-columns"
      crumbs={[{ label: "Administration", href: "/admin/administration/setup" }, { label: "Admin Setup", href: "/admin/administration/setup" }, { label: "Institute Profile" }]}
      actions={
        <Link className="esk-btn-ghost" href="/admin/settings/account">
          Account
        </Link>
      }
    >
      <form className="ip-card" onSubmit={onSubmit}>
        <header className="ip-title">
          <i className="fa-light fa-pen-to-square" aria-hidden />
          <h1>Update Profile</h1>
        </header>
        <hr className="ip-rule" />
        <p className="ip-req">
          <em>*</em> Indicates required fields
        </p>

        <div className="ip-grid">
          <div className="ip-col">
            <div className="ip-field">
              <span className="ip-label">Institute logo</span>
              <div className="ip-logo-row">
                <div className="ip-logo">
                  {preview && !removeLogo ? (
                    <img src={preview} alt={institute.name} />
                  ) : (
                    <div className="ip-logo-ph" aria-hidden>
                      <strong>YOUR</strong>
                      <span>LOGO</span>
                      <em>HERE</em>
                    </div>
                  )}
                </div>
                <div>
                  <button type="button" className="ip-change" onClick={() => fileRef.current?.click()}>
                    <i className="fa-light fa-camera" /> Change Logo
                  </button>
                  <input
                    ref={fileRef}
                    className="sr-only"
                    name="logo"
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(event) => onPickLogo(event.target.files?.[0])}
                  />
                  <p className="ip-hint">JPG, PNG. Max 500KB</p>
                  {institute.logoUrl || preview ? (
                    <button
                      type="button"
                      className="ip-remove"
                      onClick={() => {
                        setRemoveLogo(true);
                        setPreview(null);
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                    >
                      Remove logo
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <label className="ip-field">
              <span className="ip-label">
                Name of institute <em>*</em>
              </span>
              <input className="ip-input" name="name" defaultValue={institute.name} required placeholder="Institute Name" />
            </label>

            <label className="ip-field">
              <span className="ip-label">
                Target line <em>*</em>
              </span>
              <input className="ip-input" name="targetLine" defaultValue={institute.targetLine} required placeholder="Target Line" />
            </label>
          </div>

          <div className="ip-col">
            <label className="ip-field">
              <span className="ip-label">
                Phone number <em>*</em>
              </span>
              <PhoneInput className="ip-input" name="phone" defaultValue={institute.phone} required />
            </label>

            <label className="ip-field">
              <span className="ip-label">Website</span>
              <input className="ip-input" name="website" defaultValue={institute.website ?? ""} placeholder="Website URL" />
            </label>

            <label className="ip-field">
              <span className="ip-label">Email</span>
              <input className="ip-input" name="email" type="email" defaultValue={institute.email ?? ""} placeholder="info@school.com" />
            </label>

            <label className="ip-field">
              <span className="ip-label">
                Address <em>*</em>
              </span>
              <input className="ip-input" name="address" defaultValue={institute.address} required placeholder="Address" />
            </label>

            <label className="ip-field">
              <span className="ip-label">
                Country <em>*</em>
              </span>
              <select className="ip-input ip-select" name="country" defaultValue={institute.country} required>
                <option value="" disabled>
                  Select Country
                </option>
                {countryOptions.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="ip-extra">
          <label className="ip-field">
            <span className="ip-label">Timezone</span>
            <input className="ip-input" name="timezone" defaultValue={institute.timezone} />
          </label>
          <label className="ip-field">
            <span className="ip-label">Date format</span>
            <select className="ip-input ip-select" name="dateFormat" defaultValue={institute.dateFormat || "d MMMM, yyyy"}>
              <option value="d MMMM, yyyy">18 November, 2026</option>
              <option value="yyyy-MM-dd">2026-11-18</option>
              <option value="dd/MM/yyyy">18/11/2026</option>
            </select>
          </label>
          <label className="ip-field">
            <span className="ip-label">Currency</span>
            <input className="ip-input" name="currency" defaultValue={institute.currency} />
          </label>
          <label className="ip-field">
            <span className="ip-label">Currency symbol</span>
            <input className="ip-input" name="currencySymbol" defaultValue={institute.currencySymbol} />
          </label>
        </div>

        {message ? <p className="ip-note ok">{message}</p> : null}
        {error ? <p className="ip-note err">{error}</p> : null}

        <div className="ip-actions">
          <button className="ip-submit" disabled={pending} type="submit">
            <i className="fa-light fa-arrows-rotate" /> {pending ? "Updating…" : "Update Profile"}
          </button>
        </div>
      </form>
    </PageChrome>
  );
}
