"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";

export type IdCardForm = {
  title: string;
  layout: "Vertical" | "Horizontal";
  role: "Student" | "Admin" | "Employee" | "";
  pageWidthMm: string;
  pageHeightMm: string;
  photoStyle: "Circle" | "Square" | "Rounded";
  photoWidthMm: string;
  photoHeightMm: string;
  topSpaceMm: string;
  bottomSpaceMm: string;
  leftSpaceMm: string;
  rightSpaceMm: string;
  backgroundImage: string;
  profileImage: string;
  logoImage: string;
  signatureImage: string;
  showAdmissionNo: boolean;
  showName: boolean;
  showClass: boolean;
  showFatherName: boolean;
  showMotherName: boolean;
  showAddress: boolean;
  showDob: boolean;
  showBloodGroup: boolean;
};

export const emptyIdCard: IdCardForm = {
  title: "",
  layout: "Vertical",
  role: "",
  pageWidthMm: "",
  pageHeightMm: "",
  photoStyle: "Circle",
  photoWidthMm: "",
  photoHeightMm: "",
  topSpaceMm: "",
  bottomSpaceMm: "",
  leftSpaceMm: "",
  rightSpaceMm: "",
  backgroundImage: "",
  profileImage: "",
  logoImage: "",
  signatureImage: "",
  showAdmissionNo: true,
  showName: true,
  showClass: true,
  showFatherName: true,
  showMotherName: true,
  showAddress: true,
  showDob: true,
  showBloodGroup: true,
};

const FLAGS: { key: keyof IdCardForm; label: string }[] = [
  { key: "showAdmissionNo", label: "Admission no" },
  { key: "showName", label: "Name" },
  { key: "showClass", label: "Class" },
  { key: "showFatherName", label: "Father name" },
  { key: "showMotherName", label: "Mother name" },
  { key: "showAddress", label: "Address" },
  { key: "showDob", label: "Date of birth" },
  { key: "showBloodGroup", label: "Blood group" },
];

function mm(value: string, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export type IdCardPerson = {
  name: string;
  admissionNo?: string;
  className?: string;
  fatherName?: string;
  motherName?: string;
  dob?: string;
  bloodGroup?: string;
  address?: string;
  photoUrl?: string | null;
};

export function IdCardPreview({ form, person }: { form: IdCardForm; person?: IdCardPerson }) {
  const sample = {
    name: person?.name ?? "Student Name",
    admissionNo: person?.admissionNo ?? "001",
    className: person?.className ?? "One (A)",
    fatherName: person?.fatherName ?? "Mr. Father",
    motherName: person?.motherName ?? "Mrs. Mother",
    dob: person?.dob ?? "Dec 25, 2022",
    bloodGroup: person?.bloodGroup ?? "B+",
    address: person?.address ?? "1062 Chester Road, Manchester",
    photo: person?.photoUrl || form.profileImage,
    initials: (person?.name ?? "SN").slice(0, 2).toUpperCase(),
  };
  const vertical = form.layout !== "Horizontal";
  const width = mm(form.pageWidthMm, vertical ? 57 : 89);
  const height = mm(form.pageHeightMm, vertical ? 89 : 57);
  const photoW = mm(form.photoWidthMm, 21);
  const photoH = mm(form.photoHeightMm, 21);
  const padT = mm(form.topSpaceMm, 2.5);
  const padB = mm(form.bottomSpaceMm, 2.5);
  const padL = mm(form.leftSpaceMm, 3);
  const padR = mm(form.rightSpaceMm, 3);
  const radius = form.photoStyle === "Circle" ? "50%" : form.photoStyle === "Rounded" ? "10px" : "0";
  return (
    <div className="ic-preview-card" data-layout={form.layout}>
      <div className="ic-preview-head">User Id Card</div>
      <div
        className="ic-preview-body"
        style={{
          width: `${width * 3.6}px`,
          minHeight: `${height * 3.6}px`,
          padding: `${padT * 3.6}px ${padR * 3.6}px ${padB * 3.6}px ${padL * 3.6}px`,
          backgroundImage: form.backgroundImage ? `url(${form.backgroundImage})` : undefined,
        }}
      >
        {form.logoImage ? <img className="ic-logo" src={form.logoImage} alt="" /> : <span className="ic-logo-fallback">NEPATRONIX</span>}
        {sample.photo ? (
          <img className="ic-photo" src={sample.photo} alt="" style={{ width: `${photoW * 3.6}px`, height: `${photoH * 3.6}px`, borderRadius: radius }} />
        ) : (
          <span className="ic-photo ic-photo-fallback" style={{ width: `${photoW * 3.6}px`, height: `${photoH * 3.6}px`, borderRadius: radius }}>
            {sample.initials}
          </span>
        )}
        <dl>
          {form.showName ? (
            <div>
              <dt>Student name</dt>
              <dd>{sample.name}</dd>
            </div>
          ) : null}
          {form.showAdmissionNo ? (
            <div>
              <dt>Admission no</dt>
              <dd>{sample.admissionNo}</dd>
            </div>
          ) : null}
          {form.showClass ? (
            <div>
              <dt>Class</dt>
              <dd>{sample.className}</dd>
            </div>
          ) : null}
          {form.showFatherName ? (
            <div>
              <dt>Father name</dt>
              <dd>{sample.fatherName}</dd>
            </div>
          ) : null}
          {form.showMotherName ? (
            <div>
              <dt>Mother name</dt>
              <dd>{sample.motherName}</dd>
            </div>
          ) : null}
          {form.showDob ? (
            <div>
              <dt>Date of birth</dt>
              <dd>{sample.dob}</dd>
            </div>
          ) : null}
          {form.showBloodGroup ? (
            <div>
              <dt>Blood group</dt>
              <dd>{sample.bloodGroup}</dd>
            </div>
          ) : null}
          {form.showAddress ? (
            <div>
              <dt>Address</dt>
              <dd>{sample.address}</dd>
            </div>
          ) : null}
        </dl>
        {form.signatureImage ? <img className="ic-sign" src={form.signatureImage} alt="" /> : <span className="ic-sign-fallback">Signature</span>}
      </div>
    </div>
  );
}

function FileRow({
  label,
  required,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <label>
      <span className="vb-label">
        {label} {required ? <i>*</i> : null}
      </span>
      <span className="ic-file">
        <span>{value ? "Image selected" : placeholder}</span>
        <label className="vb-browse">
          Browse
          <input
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => onChange(String(reader.result ?? ""));
              reader.readAsDataURL(file);
            }}
          />
        </label>
        <button className="ic-trash" type="button" onClick={() => onChange("")} aria-label="Remove">
          <i className="fa-light fa-trash" />
        </button>
      </span>
    </label>
  );
}

export function IdCardDesigner({ cardId }: { cardId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState(emptyIdCard);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!cardId) return;
    api<IdCardForm & { id: string }>(`/office/id-cards/${cardId}`)
      .then((row) =>
        setForm({
          ...emptyIdCard,
          ...row,
          pageWidthMm: row.pageWidthMm ?? "",
          pageHeightMm: row.pageHeightMm ?? "",
          photoWidthMm: row.photoWidthMm ?? "",
          photoHeightMm: row.photoHeightMm ?? "",
          topSpaceMm: row.topSpaceMm ?? "",
          bottomSpaceMm: row.bottomSpaceMm ?? "",
          leftSpaceMm: row.leftSpaceMm ?? "",
          rightSpaceMm: row.rightSpaceMm ?? "",
          backgroundImage: row.backgroundImage ?? "",
          profileImage: row.profileImage ?? "",
          logoImage: row.logoImage ?? "",
          signatureImage: row.signatureImage ?? "",
        }),
      )
      .catch((err: Error) => setError(err.message));
  }, [cardId]);

  function pick<K extends keyof IdCardForm>(key: K, value: IdCardForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (cardId) await api(`/office/id-cards/${cardId}`, { method: "PATCH", body: JSON.stringify(form) });
      else await api("/office/id-cards", { method: "POST", body: JSON.stringify(form) });
      router.push("/admin/administration/id-cards");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the ID card.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ic-create">
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="ic-layout">
        <form className="vb-form aq-card ic-form" onSubmit={onSave}>
          <h2>{cardId ? "Edit Id Card" : "Add Id Card"}</h2>
          <label>
            <span className="vb-label">
              ID card title <i>*</i>
            </span>
            <input className={control} value={form.title} onChange={(event) => pick("title", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Admin layout</span>
            <select className={control} value={form.layout} onChange={(event) => pick("layout", event.target.value as IdCardForm["layout"])}>
              <option>Vertical</option>
              <option>Horizontal</option>
            </select>
          </label>
          <FileRow label="Background image" placeholder="Background Image" value={form.backgroundImage} onChange={(value) => pick("backgroundImage", value)} />
          <label>
            <span className="vb-label">
              Applicable user <i>*</i>
            </span>
            <select className={control} value={form.role} onChange={(event) => pick("role", event.target.value as IdCardForm["role"])} required>
              <option value="">Applicable User *</option>
              <option>Student</option>
              <option>Admin</option>
              <option>Employee</option>
            </select>
          </label>
          <div className="ic-pair">
            <label>
              <span className="vb-label">Page layout width (default 57 mm)</span>
              <input className={control} value={form.pageWidthMm} onChange={(event) => pick("pageWidthMm", event.target.value)} />
            </label>
            <label>
              <span className="vb-label">Page layout height (default 89 mm)</span>
              <input className={control} value={form.pageHeightMm} onChange={(event) => pick("pageHeightMm", event.target.value)} />
            </label>
          </div>
          <FileRow label="Profile image" placeholder="Profile Image" value={form.profileImage} onChange={(value) => pick("profileImage", value)} />
          <label>
            <span className="vb-label">User photo style</span>
            <select className={control} value={form.photoStyle} onChange={(event) => pick("photoStyle", event.target.value as IdCardForm["photoStyle"])}>
              <option value="Circle">Circle</option>
              <option value="Square">Square</option>
              <option value="Rounded">Rounded</option>
            </select>
          </label>
          <div className="ic-pair">
            <label>
              <span className="vb-label">User photo size width (default 21 mm)</span>
              <input className={control} value={form.photoWidthMm} onChange={(event) => pick("photoWidthMm", event.target.value)} />
            </label>
            <label>
              <span className="vb-label">User photo size height (default 21 mm)</span>
              <input className={control} value={form.photoHeightMm} onChange={(event) => pick("photoHeightMm", event.target.value)} />
            </label>
          </div>
          <div className="ic-space">
            <span className="vb-label">Layout spacing</span>
            <div className="ic-pair">
              <label>
                <span className="vb-label">Top space (default 2.5 mm)</span>
                <input className={control} value={form.topSpaceMm} onChange={(event) => pick("topSpaceMm", event.target.value)} />
              </label>
              <label>
                <span className="vb-label">Bottom space (default 2.5 mm)</span>
                <input className={control} value={form.bottomSpaceMm} onChange={(event) => pick("bottomSpaceMm", event.target.value)} />
              </label>
              <label>
                <span className="vb-label">Left space (default 3 mm)</span>
                <input className={control} value={form.leftSpaceMm} onChange={(event) => pick("leftSpaceMm", event.target.value)} />
              </label>
              <label>
                <span className="vb-label">Right space (default 3 mm)</span>
                <input className={control} value={form.rightSpaceMm} onChange={(event) => pick("rightSpaceMm", event.target.value)} />
              </label>
            </div>
          </div>
          <FileRow label="Logo" placeholder="Logo" value={form.logoImage} onChange={(value) => pick("logoImage", value)} />
          <FileRow label="Signature" required placeholder="Signature *" value={form.signatureImage} onChange={(value) => pick("signatureImage", value)} />
          {FLAGS.map((flag) => (
            <div className="ic-flag" key={flag.key}>
              <span className="vb-label">{flag.label}</span>
              <label>
                <input type="radio" checked={Boolean(form[flag.key])} onChange={() => pick(flag.key, true as never)} /> Yes
              </label>
              <label>
                <input type="radio" checked={!form[flag.key]} onChange={() => pick(flag.key, false as never)} /> No
              </label>
            </div>
          ))}
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save ID Card"}
          </button>
        </form>
        <aside className="aq-card ic-preview-wrap">
          <h2>Preview Id Card</h2>
          <IdCardPreview form={form} />
        </aside>
      </div>
    </div>
  );
}
