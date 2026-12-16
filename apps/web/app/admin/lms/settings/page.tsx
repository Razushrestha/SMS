"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { emptyLmsSettings, LMS_HOSTS, normalizeLmsSettings, type LmsSettings } from "@/lib/lms-settings";

function Enable({ name, value, onChange }: { name: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="ac-yesno">
      <label>
        <input type="radio" name={name} checked={value} onChange={() => onChange(true)} />
        Enable
      </label>
      <label>
        <input type="radio" name={name} checked={!value} onChange={() => onChange(false)} />
        Disable
      </label>
    </div>
  );
}

export default function LmsSettingsPage() {
  const [form, setForm] = useState<LmsSettings>(emptyLmsSettings);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<LmsSettings>("/learning/lms-settings")
      .then((row) => setForm(normalizeLmsSettings(row)))
      .catch((err: Error) => setError(err.message));
  }, []);

  function pick<K extends keyof LmsSettings>(key: K, value: LmsSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleHost(id: string) {
    setForm((current) => ({
      ...current,
      hosts: current.hosts.includes(id) ? current.hosts.filter((item) => item !== id) : [...current.hosts, id],
    }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    try {
      setForm(normalizeLmsSettings(await api<LmsSettings>("/learning/lms-settings", { method: "PATCH", body: JSON.stringify(form) })));
      setNote("LMS settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save LMS settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page sec-page uc-page vs-page lsms-page">
      <div className="aq-top">
        <h1>LMS Settings</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Settings</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      {note ? <p className="vs-note">{note}</p> : null}
      <form className="lsms-stack" onSubmit={(event) => void onSave(event)}>
        <article className="aq-card os-card lsms-card">
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
          <h2>Commission Settings</h2>
          <div className="lsms-row lsms-commission">
            <span className="vb-label">Commission Percentage</span>
            <label>
              <span className="vb-label">Admin Commission %</span>
              <input className={control} value={form.adminCommission} onChange={(event) => pick("adminCommission", event.target.value)} />
            </label>
            <label>
              <span className="vb-label">Teacher Commission %</span>
              <input className={control} value={form.teacherCommission} onChange={(event) => pick("teacherCommission", event.target.value)} />
            </label>
          </div>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Update"}
          </button>
        </article>

        <article className="aq-card lsms-card">
          <h2>Review &amp; QA Setting</h2>
          <div className="lsms-grid">
            <div className="lsms-row">
              <span className="vb-label">Show Review Option</span>
              <Enable name="showReview" value={form.showReview} onChange={(value) => pick("showReview", value)} />
            </div>
            <div className="lsms-row">
              <span className="vb-label">Show Instructor Review</span>
              <Enable name="showInstructorReview" value={form.showInstructorReview} onChange={(value) => pick("showInstructorReview", value)} />
            </div>
            <div className="lsms-row">
              <span className="vb-label">Show QA Option</span>
              <Enable name="showQa" value={form.showQa} onChange={(value) => pick("showQa", value)} />
            </div>
          </div>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Update"}
          </button>
        </article>

        <article className="aq-card lsms-card">
          <h2>LMS Checkout</h2>
          <div className="lsms-row">
            <span className="vb-label">LMS Checkout Option</span>
            <Enable name="lmsCheckout" value={form.lmsCheckout} onChange={(value) => pick("lmsCheckout", value)} />
          </div>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Update"}
          </button>
        </article>

        <article className="aq-card lsms-card">
          <h2>Pay Later Setting</h2>
          <div className="lsms-row lsms-paylater">
            <span className="vb-label">Pay Later</span>
            <Enable name="payLater" value={form.payLater} onChange={(value) => pick("payLater", value)} />
            <label>
              <span className="vb-label">Pay Later Due Day</span>
              <input className={control} value={form.payLaterDueDay} onChange={(event) => pick("payLaterDueDay", Number(event.target.value) || 0)} />
            </label>
          </div>
          <label>
            <span className="vb-label">Pay Later Message</span>
            <input className={control} value={form.payLaterMessage} onChange={(event) => pick("payLaterMessage", event.target.value)} />
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Update"}
          </button>
        </article>

        <article className="aq-card lsms-card">
          <h2>Host Settings</h2>
          <div className="lsms-hosts">
            {LMS_HOSTS.map(([id, label]) => (
              <label key={id}>
                <input type="checkbox" checked={form.hosts.includes(id)} onChange={() => toggleHost(id)} />
                {label}
              </label>
            ))}
          </div>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Update"}
          </button>
        </article>

        <article className="aq-card lsms-card">
          <h2>Others Settings</h2>
          <div className="lsms-grid">
            <div className="lsms-row">
              <span className="vb-label">Show Instructor Enrolled</span>
              <Enable name="showInstructorEnrolled" value={form.showInstructorEnrolled} onChange={(value) => pick("showInstructorEnrolled", value)} />
            </div>
            <div className="lsms-row">
              <span className="vb-label">Auto Approve Course</span>
              <Enable name="autoApproveCourse" value={form.autoApproveCourse} onChange={(value) => pick("autoApproveCourse", value)} />
            </div>
            <div className="lsms-row">
              <span className="vb-label">Show Instructor Courses</span>
              <Enable name="showInstructorCourses" value={form.showInstructorCourses} onChange={(value) => pick("showInstructorCourses", value)} />
            </div>
            <div className="lsms-row">
              <span className="vb-label">Lesson Complete Manually</span>
              <Enable name="lessonCompleteManually" value={form.lessonCompleteManually} onChange={(value) => pick("lessonCompleteManually", value)} />
            </div>
            <div className="lsms-row">
              <span className="vb-label">Video Seek Bar</span>
              <Enable name="videoSeekBar" value={form.videoSeekBar} onChange={(value) => pick("videoSeekBar", value)} />
            </div>
            <label>
              <span className="vb-label">Youtube Default Player</span>
              <select className={control} value={form.youtubeDefaultPlayer ? "yes" : "no"} onChange={(event) => pick("youtubeDefaultPlayer", event.target.value === "yes")}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </label>
          </div>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Update"}
          </button>
        </article>
      </form>
    </section>
  );
}
