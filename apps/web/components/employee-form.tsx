"use client";

import Link from "next/link";
import { FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";
import { MAX_STAFF_PHOTO_BYTES, readPhoto } from "@/lib/photo";
import { guardianNameLabel, religions, staffRoles } from "@/lib/school";

export type EmployeeRecord = {
  id?: string;
  staffCode?: string;
  name: string;
  phone: string;
  joiningDate: string;
  staffRole: string;
  monthlySalary: string;
  fatherOrHusband?: string | null;
  fatherOrHusbandRelation?: string | null;
  nationalId?: string | null;
  education?: string | null;
  gender?: string | null;
  religion?: string | null;
  bloodGroup?: string | null;
  experience?: string | null;
  email?: string | null;
  dateOfBirth?: string | null;
  address?: string | null;
  photoUrl?: string | null;
  status?: string;
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const PERSON_NAME_ERROR = "Only alphabet letters should be written";

function isAlphabetPersonName(value: string) {
  const name = value.trim();
  if (!name) return false;
  let hasLetter = false;
  for (const ch of name) {
    if (ch === " " || ch === "'" || ch === "-") continue;
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 48 && cp <= 57) return false;
    if (cp === 0x200d || (cp >= 0xfe00 && cp <= 0xfe0f)) return false;
    if ((cp >= 0x2600 && cp <= 0x27bf) || (cp >= 0x1f000 && cp <= 0x1ffff)) return false;
    if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) {
      hasLetter = true;
      continue;
    }
    if (cp <= 0x7f) return false;
    if (/^\p{L}$/u.test(ch)) {
      hasLetter = true;
      continue;
    }
    if (/^\p{M}$/u.test(ch)) continue;
    return false;
  }
  return hasLetter;
}
const OPTIONAL_FIELDS = [
  { id: "photoUrl", label: "Picture" },
  { id: "fatherOrHusband", label: "Father or husband" },
  { id: "gender", label: "Gender" },
  { id: "experience", label: "Experience" },
  { id: "nationalId", label: "National ID" },
  { id: "religion", label: "Religion" },
  { id: "email", label: "Email address" },
  { id: "education", label: "Education" },
  { id: "bloodGroup", label: "Blood group" },
  { id: "dateOfBirth", label: "Date of birth" },
  { id: "address", label: "Home address" },
] as const;

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function Field({
  label,
  required,
  hide,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  hide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`af-field${hide ? " af-off" : ""}${className ? ` ${className}` : ""}`}>
      <span>
        {label}
        {required ? <em className="emp-req"> *</em> : null}
      </span>
      {children}
    </label>
  );
}

export function EmployeeForm({ employee, readOnly = false }: { employee?: EmployeeRecord; readOnly?: boolean }) {
  const router = useRouter();
  const [hiddenFields, setHiddenFields] = useState<string[]>([]);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null | undefined>(employee?.photoUrl);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [guardianRelation, setGuardianRelation] = useState(employee?.fatherOrHusbandRelation ?? "");
  const savingRef = useRef(false);

  useEffect(() => {
    api<{ hiddenFields: string[] }>("/employees/form-settings")
      .then((data) => setHiddenFields(data.hiddenFields ?? []))
      .catch(() => undefined);
  }, []);

  const hidden = useMemo(() => new Set(hiddenFields), [hiddenFields]);
  function shown(id: string) {
    return !hidden.has(id);
  }

  async function persistHidden(next: string[]) {
    setHiddenFields(next);
    await api("/employees/form-settings", { method: "PATCH", body: JSON.stringify({ hiddenFields: next }) }).catch(() => undefined);
  }

  function toggleField(id: string) {
    const next = hidden.has(id) ? hiddenFields.filter((item) => item !== id) : [...hiddenFields, id];
    void persistHidden(next);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = {
      name: form.get("name"),
      phone: form.get("phone"),
      joiningDate: form.get("joiningDate"),
      staffRole: form.get("staffRole"),
      monthlySalary: form.get("monthlySalary"),
      fatherOrHusband: form.get("fatherOrHusband"),
      fatherOrHusbandRelation: form.get("fatherOrHusbandRelation"),
      nationalId: form.get("nationalId"),
      education: form.get("education"),
      gender: form.get("gender"),
      religion: form.get("religion"),
      bloodGroup: form.get("bloodGroup"),
      experience: form.get("experience"),
      email: form.get("email"),
      dateOfBirth: form.get("dateOfBirth"),
      address: form.get("address"),
    };
    if (photoUrl !== undefined) body.photoUrl = photoUrl;
    const employeeName = String(body.name ?? "").trim();
    const fatherName = String(body.fatherOrHusband ?? "").trim();
    const relation = String(body.fatherOrHusbandRelation ?? "").trim();
    if (fatherName && relation !== "father" && relation !== "husband") {
      savingRef.current = false;
      setSaving(false);
      setError("Choose whether this is the father or the husband");
      return;
    }
    if (!isAlphabetPersonName(employeeName) || (fatherName && !isAlphabetPersonName(fatherName))) {
      savingRef.current = false;
      setSaving(false);
      setError(PERSON_NAME_ERROR);
      return;
    }
    const salaryRaw = String(body.monthlySalary ?? "").trim();
    const salary = Number(salaryRaw);
    const salaryTooMuch =
      /[eE]/.test(salaryRaw) ||
      (Number.isFinite(salary) && salary > 9_999_999_999.99) ||
      salaryRaw.replace(/\..*$/, "").length > 10 ||
      (/^\d+(?:\.\d{1,2})?$/.test(salaryRaw) && salaryRaw.split(".")[0].length > 10);
    if (salaryTooMuch) {
      savingRef.current = false;
      setSaving(false);
      setError("Employee salary is too much");
      return;
    }
    if (!salaryRaw || !/^\d+(?:\.\d{1,2})?$/.test(salaryRaw) || !Number.isFinite(salary) || salary < 0) {
      savingRef.current = false;
      setSaving(false);
      setError("Monthly salary must be zero or more");
      return;
    }
    try {
      if (employee?.id) {
        await api(`/employees/${employee.id}`, { method: "PATCH", body: JSON.stringify({ ...body, status: employee.status ?? "active" }) });
      } else {
        await api("/employees", { method: "POST", body: JSON.stringify(body) });
      }
      router.push("/admin/employees");
      router.refresh();
    } catch (err) {
      savingRef.current = false;
      setSaving(false);
      setError(err instanceof Error ? err.message : "Could not save the employee");
    }
  }

  const title = readOnly ? "Staff Profile" : employee?.id ? "Edit Staff" : "New Staff";

  return (
    <PageChrome
      icon="fa-light fa-briefcase"
      crumbs={[{ label: "Employees", href: "/admin/employees" }, { label: title }]}
      actions={
        readOnly && employee?.id ? (
          <Link className="esk-btn-primary" href={`/admin/employees/${employee.id}/edit`}>
            <i className="fa-light fa-pen" /> Edit
          </Link>
        ) : (
          <button className="emp-customize" type="button" onClick={() => setCustomizeOpen(true)}>
            <i className="fa-light fa-sliders" /> Customize
          </button>
        )
      }
    >
      <form
        className="af-form emp-form"
        onSubmit={onSubmit}
        onReset={() => {
          setPhotoUrl(undefined);
          setError("");
        }}
      >
        {error ? <p className="sl-error" role="alert">{error}</p> : null}
        <section className="af-card">
          <div className="emp-section-head">
            <h1><span>1</span> Basic Information</h1>
            <p className="emp-legend">
              <span><i className="emp-dot req" /> Required</span>
              <span><i className="emp-dot opt" /> Optional</span>
            </p>
          </div>
          <div className="af-grid">
            <Field label="Employee name" required>
              <input
                name="name"
                defaultValue={employee?.name ?? ""}
                placeholder="Name of Employee"
                autoComplete="name"
                inputMode="text"
                aria-invalid={error === PERSON_NAME_ERROR}
                required
                readOnly={readOnly}
                onChange={(event) => {
                  if (!isAlphabetPersonName(event.target.value) && event.target.value.trim()) {
                    setError(PERSON_NAME_ERROR);
                  } else if (error === PERSON_NAME_ERROR) {
                    setError("");
                  }
                }}
              />
            </Field>
            <Field label="Mobile no for SMS/WhatsApp">
              <input name="phone" defaultValue={employee?.phone ?? ""} placeholder="e.g +44xxxxxxxxxx" readOnly={readOnly} />
            </Field>
            <Field label="Employee role" required>
              <select name="staffRole" defaultValue={employee?.staffRole ?? ""} required disabled={readOnly}>
                <option value="">-- Select Role --</option>
                {staffRoles.map((role) => (
                  <option key={role.value} value={role.value}>{role.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Picture" hide={!shown("photoUrl")}>
              {readOnly ? (
                employee?.photoUrl ? <img alt="" className="af-photo" src={employee.photoUrl} /> : <span>No picture</span>
              ) : (
                <>
                  <div className="emp-file-box">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) {
                          setPhotoUrl(null);
                          return;
                        }
                        readPhoto(file, MAX_STAFF_PHOTO_BYTES)
                          .then((url) => { setPhotoUrl(url); setError(""); })
                          .catch((err: Error) => setError(err.message));
                      }}
                    />
                  </div>
                  <small><i className="fa-light fa-triangle-exclamation" /> Max size 100KB</small>
                  {photoUrl ? <img alt="" className="af-photo" src={photoUrl} /> : null}
                </>
              )}
            </Field>
            <Field label="Date of joining" required>
              <input name="joiningDate" type="date" lang="en-US" defaultValue={employee?.joiningDate ?? today()} required readOnly={readOnly} />
            </Field>
            <Field label="Monthly salary" required>
              <input
                name="monthlySalary"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                defaultValue={employee?.monthlySalary ?? ""}
                placeholder="Monthly Salary"
                required
                readOnly={readOnly}
              />
            </Field>
          </div>
        </section>

        <section className="af-card">
          <h1><span>2</span> Other Information</h1>
          <div className="af-grid">
            <Field label="Relation" hide={!shown("fatherOrHusband")}>
              <select
                name="fatherOrHusbandRelation"
                value={guardianRelation}
                onChange={(event) => setGuardianRelation(event.target.value)}
                disabled={readOnly}
              >
                <option value="">-- Father or husband --</option>
                <option value="father">Father</option>
                <option value="husband">Husband</option>
              </select>
            </Field>
            <Field label={guardianNameLabel(guardianRelation)} hide={!shown("fatherOrHusband")}>
              <input
                name="fatherOrHusband"
                defaultValue={employee?.fatherOrHusband ?? ""}
                placeholder={guardianRelation === "husband" ? "Husband name" : guardianRelation === "father" ? "Father name" : "Name"}
                readOnly={readOnly}
              />
            </Field>
            <Field label="Gender" hide={!shown("gender")}>
              <select name="gender" defaultValue={employee?.gender ?? ""} disabled={readOnly}>
                <option value="">-- Select --</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Experience" hide={!shown("experience")}>
              <input name="experience" defaultValue={employee?.experience ?? ""} placeholder="Experience" readOnly={readOnly} />
            </Field>
            <Field label="National ID" hide={!shown("nationalId")}>
              <input name="nationalId" defaultValue={employee?.nationalId ?? ""} placeholder="National ID" readOnly={readOnly} />
            </Field>
            <Field label="Religion" hide={!shown("religion")}>
              <select name="religion" defaultValue={employee?.religion ?? ""} disabled={readOnly}>
                <option value="">-- Select --</option>
                {religions.map((religion) => <option key={religion}>{religion}</option>)}
              </select>
            </Field>
            <Field label="Email address" hide={!shown("email")}>
              <input name="email" type="email" defaultValue={employee?.email ?? ""} placeholder="Email Address" readOnly={readOnly} />
            </Field>
            <Field label="Education" hide={!shown("education")}>
              <input name="education" defaultValue={employee?.education ?? ""} placeholder="Education" readOnly={readOnly} />
            </Field>
            <Field label="Blood group" hide={!shown("bloodGroup")}>
              <select name="bloodGroup" defaultValue={employee?.bloodGroup ?? ""} disabled={readOnly}>
                <option value="">-- Select --</option>
                {BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}
              </select>
            </Field>
            <Field label="Date of birth" hide={!shown("dateOfBirth")}>
              <input name="dateOfBirth" type="date" lang="en-US" placeholder="mm/dd/yyyy" defaultValue={employee?.dateOfBirth ?? ""} readOnly={readOnly} />
            </Field>
            <Field label="Home address" hide={!shown("address")} className="emp-span-2">
              <input name="address" defaultValue={employee?.address ?? ""} placeholder="Home Address" readOnly={readOnly} />
            </Field>
          </div>
        </section>

        {error ? <p className="sl-error">{error}</p> : null}
        {readOnly ? null : (
          <div className="emp-footer">
            <button className="af-reset" type="reset">
              <i className="fa-light fa-rotate-right" /> Reset
            </button>
            <button className="af-submit" type="submit" disabled={saving} aria-busy={saving}>
              <i className="fa-solid fa-check" /> {saving ? "Saving…" : "Save"}
            </button>
          </div>
        )}
      </form>

      {customizeOpen ? (
        <div className="af-modal" role="dialog" aria-label="Customize staff form">
          <div>
            <h2>Customize form fields</h2>
            <p>Hidden fields stay off the new staff form for this school. Name, role, joining date, and salary stay required.</p>
            <ul>
              {OPTIONAL_FIELDS.map((field) => (
                <li key={field.id}>
                  <label>
                    <input type="checkbox" checked={shown(field.id)} onChange={() => toggleField(field.id)} />
                    {field.label}
                  </label>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setCustomizeOpen(false)}>Done</button>
          </div>
        </div>
      ) : null}
    </PageChrome>
  );
}
