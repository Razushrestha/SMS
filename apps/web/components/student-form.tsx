"use client";

import Link from "next/link";
import { FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";
import { readPhoto } from "@/lib/photo";
import { religions } from "@/lib/school";

type ClassRow = { id: string; name: string };
type Family = {
  id: string;
  name: string;
  code?: string;
  guardianName?: string | null;
  manualStatus?: string;
  status?: string;
  members?: string[];
  guardians?: Array<{ name: string }>;
};

function familyList(data: unknown): Family[] {
  const source = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const nested = source?.rows ?? source?.data ?? source?.families;
  const rows = Array.isArray(data) ? data : Array.isArray(nested) ? nested : [];
  const seen = new Set<string>();
  return rows.filter((row): row is Family => {
    if (!row || typeof row !== "object" || !("id" in row) || !row.id) return false;
    const item = row as Family;
    if (seen.has(item.id)) return false;
    if (item.manualStatus === "inactive" || item.status === "inactive") return false;
    seen.add(item.id);
    return true;
  });
}

function familyLabel(family: Family) {
  const members = family.members?.length
    ? family.members
    : family.guardians?.map((row) => row.name).filter(Boolean) ?? [];
  const who = [family.guardianName, ...members].filter((name, index, all) => name && all.indexOf(name) === index);
  const detail = who.length ? ` · ${who.join(", ")}` : "";
  return family.code ? `${family.code} · ${family.name}${detail}` : `${family.name}${detail}`;
}
type Student = Record<string, string | null> & { id?: string; registrationNo: string; classId: string; status?: string };
type Settings = { hiddenFields: string[] };

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const OPTIONAL_FIELDS = [
  { id: "photoUrl", label: "Picture" },
  { id: "smsPhone", label: "Mobile for SMS/WhatsApp" },
  { id: "dateOfBirth", label: "Date of birth" },
  { id: "birthId", label: "Birth form ID / NIC" },
  { id: "orphan", label: "Orphan student" },
  { id: "gender", label: "Gender" },
  { id: "caste", label: "Cast" },
  { id: "osc", label: "OSC" },
  { id: "identificationMark", label: "Identification mark" },
  { id: "previousSchool", label: "Previous school" },
  { id: "religion", label: "Religion" },
  { id: "bloodGroup", label: "Blood group" },
  { id: "previousId", label: "Previous ID / board roll no" },
  { id: "familyId", label: "Select family" },
  { id: "disease", label: "Disease if any" },
  { id: "note", label: "Additional note" },
  { id: "siblings", label: "Total siblings" },
  { id: "address", label: "Address" },
  { id: "father", label: "Father/Guardian information" },
  { id: "mother", label: "Mother information" },
] as const;

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function Field({
  label,
  hint,
  hide,
  className,
  children,
}: {
  label: string;
  hint?: string;
  hide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`af-field${hide ? " af-off" : ""}${className ? ` ${className}` : ""}`}>
      <span>
        {label}
        {hint ? <em>{hint}</em> : null}
      </span>
      {children}
    </label>
  );
}

export function StudentForm({ student }: { student?: Student }) {
  const router = useRouter();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [lastRegistration, setLastRegistration] = useState<string | null>(null);
  const [hiddenFields, setHiddenFields] = useState<string[]>([]);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [familyOpen, setFamilyOpen] = useState(false);
  const [familyName, setFamilyName] = useState("");
  const [familyPhone, setFamilyPhone] = useState("");
  const [familyId, setFamilyId] = useState(student?.familyId ?? "");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [ready, setReady] = useState(false);

  async function loadMeta() {
    setError("");
    const [classResult, familyResult, metaResult] = await Promise.allSettled([
      api<ClassRow[]>("/classes"),
      api<unknown>("/families"),
      api<{ lastRegistration: string | null; settings: Settings }>("/students/meta"),
    ]);
    if (classResult.status === "fulfilled") setClasses(classResult.value);
    else setError(classResult.reason instanceof Error ? classResult.reason.message : "Could not load classes");
    if (familyResult.status === "fulfilled") setFamilies(familyList(familyResult.value));
    else setFamilies([]);
    if (metaResult.status === "fulfilled") {
      setLastRegistration(metaResult.value.lastRegistration);
      setHiddenFields(metaResult.value.settings?.hiddenFields ?? []);
    }
    setReady(true);
  }

  useEffect(() => {
    loadMeta().catch((err: Error) => setError(err.message));
  }, []);

  const hidden = useMemo(() => new Set(hiddenFields), [hiddenFields]);
  function shown(id: string) {
    return !hidden.has(id);
  }

  async function persistHidden(next: string[]) {
    setHiddenFields(next);
    await api("/students/admission/settings", { method: "PATCH", body: JSON.stringify({ hiddenFields: next }) }).catch(() => undefined);
  }

  function toggleField(id: string) {
    const next = hidden.has(id) ? hiddenFields.filter((item) => item !== id) : [...hiddenFields, id];
    void persistHidden(next);
  }

  async function addFamily(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const saved = await api<Family>("/families", {
        method: "POST",
        body: JSON.stringify({ name: familyName, phone: familyPhone }),
      });
      const listed = familyList(await api<unknown>("/families"));
      setFamilies(listed.length ? listed : familyList([saved]));
      setFamilyId(saved.id);
      setFamilyOpen(false);
      setFamilyName("");
      setFamilyPhone("");
      setNote("Family saved and selected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the family");
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    setNote("");
    const form = event.currentTarget;
    const file = form.querySelector<HTMLInputElement>('input[name="picture"]')?.files?.[0];
    const body = Object.fromEntries(new FormData(form).entries()) as Record<string, FormDataEntryValue | null>;
    delete body.picture;
    if (body.removePhoto === "on") body.photoUrl = null;
    else if (file) body.photoUrl = await readPhoto(file);
    delete body.removePhoto;
    body.familyId = familyId;
    body.discountType = "percent";
    const discountRaw = String(body.discountPercent ?? "").trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(discountRaw) || Number(discountRaw) > 100) {
      savingRef.current = false;
      setSaving(false);
      setError("Discount percent must be between 0 and 100");
      return;
    }
    try {
      if (student?.id) {
        await api(`/students/${student.id}`, { method: "PATCH", body: JSON.stringify(body) });
        setNote("Student updated.");
        savingRef.current = false;
        setSaving(false);
      } else {
        await api("/students", { method: "POST", body: JSON.stringify(body) });
        router.push("/admin/students");
      }
    } catch (err) {
      savingRef.current = false;
      setSaving(false);
      setError(err instanceof Error ? err.message : "Could not save the student");
    }
  }

  return (
    <PageChrome
      icon="fa-light fa-user-plus"
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: student ? student.name || "Edit Student" : "Admission Form" }]}
      actions={
        <div className="af-chrome-actions">
          <button className="esk-btn-ghost" type="button" onClick={() => setCustomizeOpen(true)}>
            <i className="fa-light fa-sliders" /> Customize
          </button>
          {student ? null : (
            <Link className="esk-btn-ghost" href="/admin/students/import">
              <i className="fa-light fa-file-import" /> Import Students
            </Link>
          )}
        </div>
      }
    >
      {error ? <p className="sl-error">{error}</p> : null}
      {note ? <p className="sl-note">{note}</p> : null}
      {ready && classes.length === 0 && !error ? <p className="sl-error">Add a class before admitting a student.</p> : null}

      <form className="af-form" onSubmit={onSubmit}>
        <section className="af-card">
          <h1><span>1</span> Student Information</h1>
          <div className="af-grid">
            <Field label="Student name *">
              <input name="name" defaultValue={student?.name ?? ""} placeholder="Name of Student" required />
            </Field>
            <Field label="Registration no *" hint={lastRegistration ? `LAST: ${lastRegistration}` : undefined}>
              <input name="registrationNo" defaultValue={student?.registrationNo ?? ""} placeholder="Registration No" required readOnly={Boolean(student)} />
            </Field>
            <Field label="Select class *">
              <select name="classId" defaultValue={student?.classId ?? ""} required>
                <option value="" disabled>Select class</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
            <label className={`af-field${shown("photoUrl") ? "" : " af-off"}`}>
                <span>Picture</span>
                <input name="picture" type="file" accept="image/png,image/jpeg,image/gif,image/webp" />
                <small>Max size 100MB</small>
                {student?.photoUrl ? <img alt="" className="af-photo" src={student.photoUrl} /> : null}
                {student?.photoUrl ? (
                  <label className="af-check">
                    <input name="removePhoto" type="checkbox" /> Remove photo
                  </label>
                ) : null}
              </label>
            <Field label="Date of admission *">
              <input name="admissionDate" type="date" defaultValue={student?.admissionDate ?? today()} required />
            </Field>
            <Field label="Discount in fee *">
              <input
                name="discountPercent"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                defaultValue={student?.discountPercent ?? ""}
                placeholder="0 to 100"
                required
              />
            </Field>
            <Field label="Mobile for SMS/WhatsApp" hide={!shown("smsPhone")}>
              <input name="smsPhone" defaultValue={student?.smsPhone ?? ""} placeholder="e.g +44xxxxxxxxxx" />
            </Field>
            {student ? (
              <Field label="Status">
                <select name="status" defaultValue={student.status ?? "active"}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            ) : null}
          </div>
        </section>

        <section className="af-card">
          <h1><span>2</span> Other Information</h1>
          <div className="af-grid">
            <Field label="Date of birth" hide={!shown("dateOfBirth")}>
              <input name="dateOfBirth" type="date" defaultValue={student?.dateOfBirth ?? ""} />
            </Field>
            <Field label="Student birth form ID / NIC" hide={!shown("birthId")}>
              <input name="birthId" defaultValue={student?.birthId ?? ""} placeholder="Student Birth Form ID / NIC" />
            </Field>
            <Field label="Orphan student" hide={!shown("orphan")}>
              <select name="orphan" defaultValue={student?.orphan ?? ""}>
                <option value="">Select</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </Field>
            <Field label="Gender" hide={!shown("gender")}>
              <select name="gender" defaultValue={student?.gender ?? ""}>
                <option value="">Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </Field>
            <Field label="Cast" hide={!shown("caste")}>
              <input name="caste" defaultValue={student?.caste ?? ""} placeholder="Cast" />
            </Field>
            <Field label="OSC" hide={!shown("osc")}>
              <select name="osc" defaultValue={student?.osc ?? ""}>
                <option value="">Select</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </Field>
            <Field label="Any identification mark?" hide={!shown("identificationMark")}>
              <input name="identificationMark" defaultValue={student?.identificationMark ?? ""} placeholder="Any Identification Mark?" />
            </Field>
            <Field label="Previous school" hide={!shown("previousSchool")}>
              <input name="previousSchool" defaultValue={student?.previousSchool ?? ""} placeholder="Previous School" />
            </Field>
            <Field label="Religion" hide={!shown("religion")}>
              <select name="religion" defaultValue={student?.religion ?? ""}>
                <option value="">Religion</option>
                {religions.map((religion) => <option key={religion}>{religion}</option>)}
              </select>
            </Field>
            <Field label="Blood group" hide={!shown("bloodGroup")}>
              <select name="bloodGroup" defaultValue={student?.bloodGroup ?? ""}>
                <option value="">Blood Group</option>
                {BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}
              </select>
            </Field>
            <Field label="Previous ID / board roll no" hide={!shown("previousId")}>
              <input name="previousId" defaultValue={student?.previousId ?? ""} placeholder="Previous ID / Board Roll No" />
            </Field>
            <Field label="Select family" hide={!shown("familyId")}>
              <select name="familyId" value={familyId} onChange={(event) => setFamilyId(event.target.value)}>
                <option value="">Select</option>
                {families.map((family) => (
                  <option key={family.id} value={family.id}>{familyLabel(family)}</option>
                ))}
              </select>
            </Field>
            <Field label="Disease if any?" hide={!shown("disease")}>
              <input name="disease" defaultValue={student?.disease ?? ""} placeholder="Disease If Any?" />
            </Field>
            <Field label="Any additional note" hide={!shown("note")}>
              <input name="note" defaultValue={student?.note ?? ""} placeholder="Any Additional Note" />
            </Field>
            <Field label="Total siblings" hide={!shown("siblings")}>
              <input name="siblings" defaultValue={student?.siblings ?? ""} placeholder="Total Siblings" />
            </Field>
            <Field label="Address" hide={!shown("address")} className="af-span-2">
              <input name="address" defaultValue={student?.address ?? ""} placeholder="Address" />
            </Field>
            <div className="af-add-parents">
              <button type="button" onClick={() => { persistHidden(hiddenFields.filter((item) => item !== "father" && item !== "mother")); setFamilyOpen(true); }}>
                <i className="fa-light fa-plus" /> Add Parents
              </button>
            </div>
          </div>
        </section>

        <section className={`af-card${shown("father") ? "" : " af-off"}`} id="af-father">
            <h1><span>3</span> Father/Guardian Information</h1>
            <div className="af-grid">
              <Field label="Father name"><input name="fatherName" defaultValue={student?.fatherName ?? ""} placeholder="Father Name" /></Field>
              <Field label="Father national ID"><input name="fatherNationalId" defaultValue={student?.fatherNationalId ?? ""} placeholder="Father National ID" /></Field>
              <Field label="Occupation"><input name="fatherOccupation" defaultValue={student?.fatherOccupation ?? ""} placeholder="Occupation" /></Field>
              <Field label="Education"><input name="fatherEducation" defaultValue={student?.fatherEducation ?? ""} placeholder="Education" /></Field>
              <Field label="Mobile no"><input name="fatherMobile" defaultValue={student?.fatherMobile ?? ""} placeholder="Mobile No" /></Field>
              <Field label="Profession"><input name="fatherProfession" defaultValue={student?.fatherProfession ?? ""} placeholder="Profession" /></Field>
              <div />
              <div />
              <Field label="Income"><input name="fatherIncome" defaultValue={student?.fatherIncome ?? ""} placeholder="Income" /></Field>
            </div>
          </section>

        <section className={`af-card${shown("mother") ? "" : " af-off"}`}>
            <h1><span>4</span> Mother Information</h1>
            <div className="af-grid">
              <Field label="Mother name"><input name="motherName" defaultValue={student?.motherName ?? ""} placeholder="Mother Name" /></Field>
              <Field label="Mother national ID"><input name="motherNationalId" defaultValue={student?.motherNationalId ?? ""} placeholder="Mother National ID" /></Field>
              <Field label="Occupation"><input name="motherOccupation" defaultValue={student?.motherOccupation ?? ""} placeholder="Occupation" /></Field>
              <Field label="Education"><input name="motherEducation" defaultValue={student?.motherEducation ?? ""} placeholder="Education" /></Field>
              <Field label="Mobile no"><input name="motherMobile" defaultValue={student?.motherMobile ?? ""} placeholder="Mobile No" /></Field>
              <Field label="Profession"><input name="motherProfession" defaultValue={student?.motherProfession ?? ""} placeholder="Profession" /></Field>
              <div />
              <div />
              <Field label="Income"><input name="motherIncome" defaultValue={student?.motherIncome ?? ""} placeholder="Income" /></Field>
            </div>
          </section>

        <section className="af-card">
          <h1><span>5</span> Documents Upload</h1>
          <div className="af-desktop">
            <i className="fa-light fa-desktop" />
            <strong>Desktop Subscription Required</strong>
            <p>Document upload is available with the Desktop Version only.</p>
          </div>
        </section>

        <div className="af-footer">
          <button className="af-reset" type="reset">
            <i className="fa-light fa-rotate-right" /> Reset
          </button>
          <button className="af-submit" type="submit" disabled={saving || classes.length === 0} aria-busy={saving}>
            <i className="fa-solid fa-check" /> {saving ? "Saving…" : "Submit"}
          </button>
        </div>
      </form>

      {customizeOpen ? (
        <div className="af-modal" role="dialog" aria-label="Customize admission form">
          <div>
            <h2>Customize form fields</h2>
            <p>Hidden fields stay off the admission form for this school. Name, registration, class, admission date, and discount stay required.</p>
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

      {familyOpen ? (
        <div className="af-modal" role="dialog" aria-label="Add parents">
          <form onSubmit={addFamily}>
            <h2>Add parents / family</h2>
            <label className="af-field">
              <span>Family name</span>
              <input value={familyName} onChange={(event) => setFamilyName(event.target.value)} required />
            </label>
            <label className="af-field">
              <span>Phone</span>
              <input value={familyPhone} onChange={(event) => setFamilyPhone(event.target.value)} />
            </label>
            <div className="af-footer">
              <button className="af-reset" type="button" onClick={() => setFamilyOpen(false)}>Cancel</button>
              <button className="af-submit" type="submit">Save family</button>
            </div>
          </form>
        </div>
      ) : null}
    </PageChrome>
  );
}
