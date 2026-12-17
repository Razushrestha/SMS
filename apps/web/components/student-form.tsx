"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { readPhoto } from "@/lib/photo";
import { PhoneInput } from "@/components/phone-input";
import { religions } from "@/lib/school";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };
type ExtraParent = { name: string; occupation: string; phone: string };
type ExtraCustom = { label: string; value: string };
type Extra = {
  bankName?: string;
  bankAccount?: string;
  bankHolder?: string;
  documentNotes?: string;
  parents?: ExtraParent[];
  documents?: Array<{ name: string; dataUrl: string }>;
  custom?: ExtraCustom[];
};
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
type Category = { id: string; name: string };
type Student = Record<string, string | null> & {
  id?: string;
  registrationNo: string;
  classId: string;
  categoryId?: string | null;
  discountType?: string | null;
  discountAmount?: string | null;
  discountReason?: string | null;
  extra?: Extra | string | null;
  status?: string;
};
type Settings = { hiddenFields: string[] };

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const TABS = [
  { id: "personal", label: "Personal Info" },
  { id: "parents", label: "Parents & Guardian Info" },
  { id: "documents", label: "Document Info" },
  { id: "previous", label: "Previous School Information" },
  { id: "other", label: "Other Info" },
  { id: "custom", label: "Custom Field" },
] as const;

const OPTIONAL_FIELDS = [
  { id: "photoUrl", label: "Student photo" },
  { id: "smsPhone", label: "Phone number" },
  { id: "email", label: "Email address" },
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
  { id: "categoryId", label: "Student category" },
  { id: "familyId", label: "Select family" },
  { id: "disease", label: "Disease if any" },
  { id: "note", label: "Additional note" },
  { id: "siblings", label: "Total siblings" },
  { id: "address", label: "Address" },
  { id: "father", label: "Father information" },
  { id: "mother", label: "Mother information" },
] as const;

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function academicYears() {
  const year = new Date().getFullYear();
  return [year - 1, year, year + 1].map((item) => `${item}(Jan-Dec)`);
}

function nextRegistration(last: string | null) {
  if (!last) return "1";
  const match = /^(.*?)(\d+)$/.exec(last);
  if (!match) return `${last}1`;
  return `${match[1]}${String(Number(match[2]) + 1).padStart(match[2].length, "0")}`;
}

function splitName(student?: Student) {
  if (student?.firstName) return { first: student.firstName, last: student.lastName ?? "" };
  const parts = (student?.name ?? "").trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

function extraOf(student?: Student): Extra {
  const raw = student?.extra;
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as Extra;
    } catch {
      return {};
    }
  }
  return raw;
}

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
  const members = family.members?.length ? family.members : family.guardians?.map((row) => row.name).filter(Boolean) ?? [];
  const who = [family.guardianName, ...members].filter((name, index, all) => name && all.indexOf(name) === index);
  const detail = who.length ? ` · ${who.join(", ")}` : "";
  return family.code ? `${family.code} · ${family.name}${detail}` : `${family.name}${detail}`;
}

async function readAttachment(file: File) {
  if (file.size > 1_500_000) throw new Error("Each document must be 1.5 MB or smaller");
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the document"));
    reader.readAsDataURL(file);
  });
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="sa-field">
      <span>
        {label}
        {required ? " *" : ""}
      </span>
      {children}
    </label>
  );
}

export function StudentForm({ student }: { student?: Student }) {
  const router = useRouter();
  const names = splitName(student);
  const extra = extraOf(student);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("personal");
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [categoryId, setCategoryId] = useState(student?.categoryId ?? "");
  const [discountType, setDiscountType] = useState(student?.discountType === "fixed" ? "fixed" : "percent");
  const [lastRegistration, setLastRegistration] = useState<string | null>(null);
  const [hiddenFields, setHiddenFields] = useState<string[]>([]);
  const [familyOpen, setFamilyOpen] = useState(false);
  const [familyName, setFamilyName] = useState("");
  const [familyPhone, setFamilyPhone] = useState("");
  const [familyId, setFamilyId] = useState(student?.familyId ?? "");
  const [classId, setClassId] = useState(student?.classId ?? "");
  const [sectionId, setSectionId] = useState(student?.sectionId ?? "");
  const [guardianRelation, setGuardianRelation] = useState(student?.guardianRelation || "other");
  const [photoName, setPhotoName] = useState("");
  const [docNames, setDocNames] = useState(["01", "01", "01", "01"]);
  const [extraParents, setExtraParents] = useState<ExtraParent[]>(extra.parents?.length ? extra.parents : []);
  const [customFields, setCustomFields] = useState<ExtraCustom[]>(extra.custom?.length ? extra.custom : [{ label: "", value: "" }]);
  const [registrationNo, setRegistrationNo] = useState(student?.registrationNo ?? "");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const savingRef = useRef(false);
  const photoRef = useRef<HTMLInputElement>(null);

  const sections = useMemo(() => classes.find((item) => item.id === classId)?.sections ?? [], [classes, classId]);
  const hidden = useMemo(() => new Set(hiddenFields), [hiddenFields]);
  const years = useMemo(academicYears, []);

  function shown(id: string) {
    return !hidden.has(id);
  }

  async function loadMeta() {
    setError("");
    const [classResult, familyResult, categoryResult, metaResult] = await Promise.allSettled([
      api<ClassRow[]>("/classes"),
      api<unknown>("/families"),
      api<Category[]>("/student-categories"),
      api<{ lastRegistration: string | null; settings: Settings }>("/students/meta"),
    ]);
    if (classResult.status === "fulfilled") setClasses(classResult.value);
    else setError(classResult.reason instanceof Error ? classResult.reason.message : "Could not load classes");
    if (familyResult.status === "fulfilled") setFamilies(familyList(familyResult.value));
    if (categoryResult.status === "fulfilled") setCategories(categoryResult.value);
    else setFamilies([]);
    if (metaResult.status === "fulfilled") {
      setLastRegistration(metaResult.value.lastRegistration);
      setHiddenFields(metaResult.value.settings?.hiddenFields ?? []);
      if (!student) setRegistrationNo(nextRegistration(metaResult.value.lastRegistration));
    }
    setReady(true);
  }

  useEffect(() => {
    loadMeta().catch((err: Error) => setError(err.message));
  }, []);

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
      const saved = await api<Family>("/families", { method: "POST", body: JSON.stringify({ name: familyName, phone: familyPhone }) });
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
    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    body.name = [firstName, lastName].filter(Boolean).join(" ");
    if (body.removePhoto === "on") body.photoUrl = null;
    else if (file) body.photoUrl = await readPhoto(file);
    delete body.removePhoto;
    body.familyId = familyId;
    body.classId = classId;
    body.sectionId = sectionId;
    body.categoryId = categoryId;
    body.discountType = discountType;
    if (!String(body.discountPercent ?? "").trim()) body.discountPercent = "0";
    if (discountType !== "fixed") {
      body.discountAmount = "0";
      body.discountReason = "";
    }
    const documents: Extra["documents"] = extra.documents ? [...extra.documents] : [];
    for (let index = 0; index < 4; index += 1) {
      const attachment = form.querySelector<HTMLInputElement>(`input[name="document${index}"]`)?.files?.[0];
      if (!attachment) continue;
      try {
        documents[index] = { name: attachment.name, dataUrl: await readAttachment(attachment) };
      } catch (err) {
        savingRef.current = false;
        setSaving(false);
        setError(err instanceof Error ? err.message : "Could not read the document");
        return;
      }
    }
    body.extra = JSON.stringify({
      bankName: String(body.bankName ?? "").trim(),
      bankAccount: String(body.bankAccount ?? "").trim(),
      bankHolder: String(body.bankHolder ?? "").trim(),
      documentNotes: String(body.documentNotes ?? "").trim(),
      parents: extraParents.filter((row) => row.name || row.phone),
      documents: documents.filter((row) => row?.dataUrl),
      custom: customFields.filter((row) => row.label.trim()),
    });
    delete body.bankName;
    delete body.bankAccount;
    delete body.bankHolder;
    delete body.documentNotes;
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
    <section className="sa-page">
      <div className="aq-top">
        <h1>Student Admission</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Student Admission</strong>
        </nav>
      </div>

      <div className="sa-shell">
        <div className="sa-toolbar">
          <h2>Add Student</h2>
          <div className="sa-actions">
            {student ? null : (
              <Link className="sa-import" href="/admin/students/import">
                <i className="fa-solid fa-plus" /> Import Student
              </Link>
            )}
            <button className="sa-save" type="submit" form="sa-admission" disabled={saving || (ready && classes.length === 0)}>
              <i className="fa-solid fa-check" /> {saving ? "Saving…" : "Save Student"}
            </button>
            <Link className="os-fab" href="/admin" title="Dashboard">
              <i className="fa-solid fa-house" />
            </Link>
          </div>
        </div>

      <form id="sa-admission" onSubmit={onSubmit}>

        <div className="sa-tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              className={tab === item.id ? "is-on" : undefined}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error ? <p className="sl-error">{error}</p> : null}
        {note ? <p className="sl-note">{note}</p> : null}
        {ready && classes.length === 0 && !error ? <p className="sl-error">Add a class before admitting a student.</p> : null}

        <div className={tab === "personal" ? "sa-pane" : "sa-pane is-off"}>
          <div className="sa-split">
            <article className="sa-card">
              <h3>Academic Information</h3>
              <div className="sa-fields">
                <Field label="Academic Year" required>
                  <select name="academicSession" defaultValue={student?.academicSession || years[1]} required>
                    {years.map((year) => (
                      <option key={year}>{year}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Class" required>
                  <select
                    name="classId"
                    value={classId}
                    required
                    onChange={(event) => {
                      setClassId(event.target.value);
                      setSectionId("");
                    }}
                  >
                    <option value="">Class *</option>
                    {classes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Section">
                  <select name="sectionId" value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
                    <option value="">Section</option>
                    {sections.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Admission Number">
                  <input name="registrationNo" value={registrationNo} onChange={(event) => setRegistrationNo(event.target.value)} required readOnly={Boolean(student)} />
                  {lastRegistration ? <small className="sa-hint">Last: {lastRegistration}</small> : null}
                </Field>
                <Field label="Admission Date">
                  <input name="admissionDate" type="date" defaultValue={student?.admissionDate ?? today()} required />
                </Field>
                <Field label="Roll">
                  <input name="rollNo" defaultValue={student?.rollNo ?? ""} />
                </Field>
                {shown("categoryId") ? (
                  <Field label="Student Category">
                    <select name="categoryId" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                      <option value="">Select</option>
                      {categories.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : null}
              </div>
            </article>

            <article className="sa-card">
              <h3>Personal Info</h3>
              <div className="sa-fields">
                <Field label="First Name" required>
                  <input name="firstName" defaultValue={names.first} required />
                </Field>
                <Field label="Last Name">
                  <input name="lastName" defaultValue={names.last} />
                </Field>
                <Field label="Gender" required>
                  <select name="gender" defaultValue={student?.gender ?? ""} required>
                    <option value="">Gender *</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Others</option>
                  </select>
                </Field>
                <Field label="Date of Birth" required>
                  <input name="dateOfBirth" type="date" defaultValue={student?.dateOfBirth ?? ""} required />
                </Field>
                <label className={`sa-field sa-span-2${shown("photoUrl") ? "" : " is-off"}`}>
                  <span>Student Photo</span>
                  <span className="sa-file">
                    <em>{photoName || (student?.photoUrl ? "Photo on file" : "")}</em>
                    <input ref={photoRef} name="picture" type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(event) => setPhotoName(event.target.files?.[0]?.name ?? "")} />
                    <button type="button" onClick={() => photoRef.current?.click()}>
                      Browse
                    </button>
                  </span>
                  {student?.photoUrl ? (
                    <label className="sa-check">
                      <input name="removePhoto" type="checkbox" /> Remove photo
                    </label>
                  ) : null}
                </label>
              </div>
            </article>

            <article className="sa-card">
              <h3>Contact Information</h3>
              <div className="sa-fields">
                <label className={`sa-field${shown("email") ? "" : " is-off"}`}>
                  <span>Email Address</span>
                  <input name="email" type="email" defaultValue={student?.email ?? ""} />
                </label>
                <Field label="Phone Number">
                  <PhoneInput name="smsPhone" defaultValue={student?.smsPhone ?? ""} />
                </Field>
              </div>
            </article>

            <article className="sa-card">
              <h3>Medical Record</h3>
              <div className="sa-fields">
                <Field label="Blood Group">
                  <select name="bloodGroup" defaultValue={student?.bloodGroup ?? ""}>
                    <option value="">Blood Group</option>
                    {BLOOD_GROUPS.map((group) => (
                      <option key={group}>{group}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Disease If Any">
                  <input name="disease" defaultValue={student?.disease ?? ""} />
                </Field>
                <Field label="Identification Mark">
                  <input name="identificationMark" defaultValue={student?.identificationMark ?? ""} className="sa-span-2" />
                </Field>
              </div>
            </article>
          </div>
        </div>

        <div className={tab === "parents" ? "sa-pane" : "sa-pane is-off"}>
          <div className="sa-parent-bar">
            <button
              className="sa-add"
              type="button"
              onClick={() => {
                setExtraParents((rows) => [...rows, { name: "", occupation: "", phone: "" }]);
                setFamilyOpen(true);
              }}
            >
              <i className="fa-solid fa-plus" /> Add Parents
            </button>
          </div>
          <div className="sa-split">
            <article className={`sa-card${shown("father") ? "" : " is-off"}`}>
              <h3>Fathers Info</h3>
              <div className="sa-fields">
                <Field label="Father Name">
                  <input name="fatherName" defaultValue={student?.fatherName ?? ""} />
                </Field>
                <Field label="Occupation">
                  <input name="fatherOccupation" defaultValue={student?.fatherOccupation ?? ""} />
                </Field>
                <Field label="Father Phone">
                  <PhoneInput name="fatherMobile" defaultValue={student?.fatherMobile ?? ""} />
                </Field>
                <Field label="Education">
                  <input name="fatherEducation" defaultValue={student?.fatherEducation ?? ""} />
                </Field>
              </div>
            </article>
            <article className="sa-card">
              <h3>Guardian Info</h3>
              <div className="sa-radios">
                <span>Relation With Guardian</span>
                <label>
                  <input type="radio" name="guardianRelation" value="father" checked={guardianRelation === "father"} onChange={() => setGuardianRelation("father")} /> Father
                </label>
                <label>
                  <input type="radio" name="guardianRelation" value="mother" checked={guardianRelation === "mother"} onChange={() => setGuardianRelation("mother")} /> Mother
                </label>
                <label>
                  <input type="radio" name="guardianRelation" value="other" checked={guardianRelation === "other"} onChange={() => setGuardianRelation("other")} /> Others
                </label>
              </div>
              <div className="sa-fields">
                <Field label="Relation With Guardian">
                  <input name="guardianName" defaultValue={student?.guardianName ?? (guardianRelation === "other" ? "Other" : "")} />
                </Field>
                <Field label="Guardians Phone">
                  <PhoneInput name="guardianPhone" defaultValue={student?.guardianPhone ?? ""} />
                </Field>
                <Field label="Guardians Email">
                  <input name="guardianEmail" defaultValue={student?.guardianEmail ?? ""} />
                </Field>
              </div>
            </article>
            <article className={`sa-card${shown("mother") ? "" : " is-off"}`}>
              <h3>Mothers Info</h3>
              <div className="sa-fields">
                <Field label="Mother Name">
                  <input name="motherName" defaultValue={student?.motherName ?? ""} />
                </Field>
                <Field label="Occupation">
                  <input name="motherOccupation" defaultValue={student?.motherOccupation ?? ""} />
                </Field>
                <Field label="Mother Phone">
                  <PhoneInput name="motherMobile" defaultValue={student?.motherMobile ?? ""} />
                </Field>
                <Field label="Education">
                  <input name="motherEducation" defaultValue={student?.motherEducation ?? ""} />
                </Field>
              </div>
            </article>
            {extraParents.map((row, index) => (
              <article className="sa-card" key={`parent-${index}`}>
                <h3>Additional Parent</h3>
                <div className="sa-fields">
                  <Field label="Name">
                    <input value={row.name} onChange={(event) => setExtraParents((rows) => rows.map((item, at) => (at === index ? { ...item, name: event.target.value } : item)))} />
                  </Field>
                  <Field label="Occupation">
                    <input value={row.occupation} onChange={(event) => setExtraParents((rows) => rows.map((item, at) => (at === index ? { ...item, occupation: event.target.value } : item)))} />
                  </Field>
                  <Field label="Phone">
                    <PhoneInput value={row.phone} onChange={(value) => setExtraParents((rows) => rows.map((item, at) => (at === index ? { ...item, phone: value } : item)))} />
                  </Field>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className={tab === "documents" ? "sa-pane" : "sa-pane is-off"}>
          <div className="sa-split">
            <article className="sa-card">
              <h3>Document Info</h3>
              <textarea name="documentNotes" defaultValue={extra.documentNotes ?? ""} rows={3} />
            </article>
            <article className="sa-card">
              <h3>Bank Information</h3>
              <div className="sa-fields">
                <Field label="Bank Name">
                  <input name="bankName" defaultValue={extra.bankName ?? ""} />
                </Field>
                <Field label="Account Number">
                  <input name="bankAccount" defaultValue={extra.bankAccount ?? ""} />
                </Field>
                <Field label="Account Holder">
                  <input name="bankHolder" defaultValue={extra.bankHolder ?? ""} className="sa-span-2" />
                </Field>
              </div>
            </article>
          </div>
          <article className="sa-card">
            <h3>Document Attachment</h3>
            <div className="sa-docs">
              {[0, 1, 2, 3].map((index) => (
                <label className="sa-file" key={index}>
                  <em>{docNames[index]}</em>
                  <input
                    name={`document${index}`}
                    type="file"
                    onChange={(event) => {
                      const name = event.target.files?.[0]?.name ?? "01";
                      setDocNames((rows) => rows.map((item, at) => (at === index ? name : item)));
                    }}
                  />
                  <button type="button" onClick={(event) => (event.currentTarget.previousElementSibling as HTMLInputElement | null)?.click()}>
                    Browse
                  </button>
                </label>
              ))}
            </div>
          </article>
        </div>

        <div className={tab === "previous" ? "sa-pane" : "sa-pane is-off"}>
          <article className="sa-card">
            <h3>Previous School Information</h3>
            <div className="sa-fields">
              <Field label="Previous School">
                <input name="previousSchool" defaultValue={student?.previousSchool ?? ""} />
              </Field>
              <Field label="Previous ID / Board Roll No">
                <input name="previousId" defaultValue={student?.previousId ?? ""} />
              </Field>
              <Field label="Birth Form ID / NIC">
                <input name="birthId" defaultValue={student?.birthId ?? ""} />
              </Field>
            </div>
          </article>
        </div>

        <div className={tab === "other" ? "sa-pane" : "sa-pane is-off"}>
          <article className="sa-card">
            <h3>Other Info</h3>
            <div className="sa-fields">
              <Field label="Religion">
                <select name="religion" defaultValue={student?.religion ?? ""}>
                  <option value="">Religion</option>
                  {religions.map((religion) => (
                    <option key={religion}>{religion}</option>
                  ))}
                  <option value="Protestantism">Protestantism</option>
                </select>
              </Field>
              <Field label="Cast">
                <input name="caste" defaultValue={student?.caste ?? ""} />
              </Field>
              <Field label="Orphan Student">
                <select name="orphan" defaultValue={student?.orphan ?? ""}>
                  <option value="">Select</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </Field>
              <Field label="OSC">
                <select name="osc" defaultValue={student?.osc ?? ""}>
                  <option value="">Select</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </Field>
              <Field label="Total Siblings">
                <input name="siblings" defaultValue={student?.siblings ?? ""} />
              </Field>
              <Field label="Discount Type">
                <select name="discountType" value={discountType} onChange={(event) => setDiscountType(event.target.value === "fixed" ? "fixed" : "percent")}>
                  <option value="percent">Percent</option>
                  <option value="fixed">Fixed</option>
                </select>
              </Field>
              <Field label={discountType === "fixed" ? "Discount Amount" : "Discount In Fee %"}>
                {discountType === "fixed" ? (
                  <input name="discountAmount" defaultValue={student?.discountAmount ?? "0"} />
                ) : (
                  <input name="discountPercent" defaultValue={student?.discountPercent ?? "0"} />
                )}
              </Field>
              {discountType === "fixed" ? (
                <Field label="Discount Reason" required>
                  <input name="discountReason" defaultValue={student?.discountReason ?? ""} />
                </Field>
              ) : null}
              <Field label="Select Family">
                <select name="familyId" value={familyId} onChange={(event) => setFamilyId(event.target.value)}>
                  <option value="">Select</option>
                  {families.map((family) => (
                    <option key={family.id} value={family.id}>
                      {familyLabel(family)}
                    </option>
                  ))}
                </select>
              </Field>
              {student ? (
                <Field label="Status">
                  <select name="status" defaultValue={student.status ?? "active"}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </Field>
              ) : null}
              <Field label="Address">
                <input name="address" defaultValue={student?.address ?? ""} className="sa-span-2" />
              </Field>
              <Field label="Additional Note">
                <input name="note" defaultValue={student?.note ?? ""} className="sa-span-2" />
              </Field>
            </div>
          </article>
        </div>

        <div className={tab === "custom" ? "sa-pane" : "sa-pane is-off"}>
          <article className="sa-card">
            <h3>Custom Field</h3>
            {customFields.map((row, index) => (
              <div className="sa-fields" key={`custom-${index}`}>
                <Field label="Field Label">
                  <input value={row.label} onChange={(event) => setCustomFields((rows) => rows.map((item, at) => (at === index ? { ...item, label: event.target.value } : item)))} />
                </Field>
                <Field label="Value">
                  <input value={row.value} onChange={(event) => setCustomFields((rows) => rows.map((item, at) => (at === index ? { ...item, value: event.target.value } : item)))} />
                </Field>
              </div>
            ))}
            <button className="sa-add" type="button" onClick={() => setCustomFields((rows) => [...rows, { label: "", value: "" }])}>
              <i className="fa-solid fa-plus" /> Add Field
            </button>
            <ul className="sa-custom-flags">
              {OPTIONAL_FIELDS.map((field) => (
                <li key={field.id}>
                  <label>
                    <input type="checkbox" checked={shown(field.id)} onChange={() => toggleField(field.id)} />
                    Show {field.label}
                  </label>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </form>
      </div>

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
              <PhoneInput value={familyPhone} onChange={setFamilyPhone} />
            </label>
            <div className="af-footer">
              <button className="af-reset" type="button" onClick={() => setFamilyOpen(false)}>
                Cancel
              </button>
              <button className="af-submit" type="submit">
                Save family
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
