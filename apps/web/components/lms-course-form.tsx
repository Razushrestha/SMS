"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { RichText } from "@/components/rich-text";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";

type Category = { id: string; name: string };
type Subcategory = { id: string; categoryId: string; name: string };
type Staff = { id: string; name: string; status?: string };
type Option = { id: string; name: string };
type CourseOption = { id: string; title: string };
type CourseDetail = {
  id?: string;
  title: string;
  dripContent: boolean;
  instructorId: string;
  assistantTeacherId: string;
  prerequisites: string;
  overview: string;
  description: string;
  categoryId: string;
  categoryName: string;
  subcategoryId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  modeOfDelivery: string;
  level: string;
  completeSequence: boolean;
  viewScope: string;
  durationMinutes: number | null;
  certificateTemplateId: string;
  previewImage: string;
  isFree: boolean;
  price: string;
  discountPrice: string;
  relatedCourseId: string;
  metaKeywords: string;
  metaDescription: string;
};

type Level = { id: string; name: string; status: string };
const empty: CourseDetail = {
  title: "",
  dripContent: false,
  instructorId: "",
  assistantTeacherId: "",
  prerequisites: "",
  overview: "",
  description: "",
  categoryId: "",
  categoryName: "",
  subcategoryId: "",
  classId: "",
  sectionId: "",
  subjectId: "",
  modeOfDelivery: "online",
  level: "",
  completeSequence: false,
  viewScope: "public",
  durationMinutes: null,
  certificateTemplateId: "",
  previewImage: "",
  isFree: false,
  price: "",
  discountPrice: "",
  relatedCourseId: "",
  metaKeywords: "",
  metaDescription: "",
};

function yesNo(value: boolean, onChange: (value: boolean) => void, name: string) {
  return (
    <div className="ac-yesno">
      <label>
        <input type="radio" name={name} checked={!value} onChange={() => onChange(false)} />
        No
      </label>
      <label>
        <input type="radio" name={name} checked={value} onChange={() => onChange(true)} />
        Yes
      </label>
    </div>
  );
}

export function LmsCourseForm({ courseId }: { courseId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [certificates, setCertificates] = useState<Option[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const sectionOptions = form.classId ? sectionsForClass(classes, form.classId, sections) : [];
  const subOptions = useMemo(
    () => subcategories.filter((row) => row.categoryId === form.categoryId),
    [subcategories, form.categoryId],
  );

  useEffect(() => {
    Promise.all([
      api<Category[]>("/learning/course-categories"),
      api<Subcategory[]>("/learning/course-subcategories"),
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<Staff[]>("/employees"),
      api<Array<{ id: string; name: string }>>("/learning/certificate-templates"),
      api<CourseOption[]>("/learning/courses"),
      api<Level[]>("/learning/course-levels"),
      courseId ? api<CourseDetail>(`/learning/courses/${courseId}`) : Promise.resolve(null),
    ])
      .then(([categoryRows, subRows, classRows, sectionRows, employeeRows, templateRows, courseRows, levelRows, detail]) => {
        setCategories(categoryRows);
        setSubcategories(subRows);
        setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
        setSections(sectionRows);
        setStaff(employeeRows.filter((row) => row.status !== "inactive"));
        setCertificates(templateRows.map((row) => ({ id: row.id, name: row.name })));
        setCourses(courseRows.filter((row) => row.id !== courseId));
        setLevels(levelRows.filter((row) => row.status === "active"));
        if (detail) {
          setForm({
            title: detail.title,
            dripContent: detail.dripContent,
            instructorId: detail.instructorId ?? "",
            assistantTeacherId: detail.assistantTeacherId ?? "",
            prerequisites: detail.prerequisites ?? "",
            overview: detail.overview ?? "",
            description: detail.description ?? "",
            categoryId: detail.categoryId,
            categoryName: "",
            subcategoryId: detail.subcategoryId ?? "",
            classId: detail.classId ?? "",
            sectionId: detail.sectionId ?? "",
            subjectId: detail.subjectId ?? "",
            modeOfDelivery: detail.modeOfDelivery || "online",
            level: detail.level ?? "",
            completeSequence: detail.completeSequence,
            viewScope: detail.viewScope || "public",
            durationMinutes: detail.durationMinutes,
            certificateTemplateId: detail.certificateTemplateId ?? "",
            previewImage: detail.previewImage ?? "",
            isFree: detail.isFree,
            price: detail.price ?? "",
            discountPrice: detail.discountPrice ?? "",
            relatedCourseId: detail.relatedCourseId ?? "",
            metaKeywords: detail.metaKeywords ?? "",
            metaDescription: detail.metaDescription ?? "",
          });
        }
      })
      .catch((err: Error) => setError(err.message));
  }, [courseId]);

  useEffect(() => {
    if (!form.classId) {
      setSubjects([]);
      return;
    }
    api<Option[]>(`/subjects?classId=${form.classId}`)
      .then(setSubjects)
      .catch((err: Error) => setError(err.message));
  }, [form.classId]);

  function pick<K extends keyof typeof empty>(key: K, value: (typeof empty)[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "categoryId") next.subcategoryId = "";
      if (key === "classId") {
        next.sectionId = "";
        next.subjectId = "";
      }
      if (key === "isFree" && value === true) {
        next.price = "0";
        next.discountPrice = "";
      }
      return next;
    });
  }

  async function onFile(file?: File) {
    if (!file) return;
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setError("Preview image must be jpg, jpeg, png, or webp.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Preview image must be 2 MB or smaller.");
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    pick("previewImage", `data:${file.type || "image/jpeg"};base64,${btoa(binary)}`);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const title = form.title.trim();
    if (!isSchoolTitle(title)) {
      setError(title ? SCHOOL_TITLE_ERROR : "Title is required.");
      return;
    }
    if (!form.categoryId && !form.categoryName.trim()) {
      setError("Course category is required.");
      return;
    }
    if (!form.isFree && !form.price.trim()) {
      setError("Price is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({
        title,
        dripContent: form.dripContent,
        instructorId: form.instructorId,
        assistantTeacherId: form.assistantTeacherId,
        prerequisites: form.prerequisites,
        overview: form.overview,
        description: form.description,
        categoryId: form.categoryId,
        categoryName: form.categoryName.trim(),
        subcategoryId: form.subcategoryId,
        classId: form.classId,
        sectionId: form.sectionId,
        subjectId: form.subjectId,
        modeOfDelivery: form.modeOfDelivery,
        level: form.level,
        completeSequence: form.completeSequence,
        viewScope: form.viewScope,
        durationMinutes: form.durationMinutes,
        certificateTemplateId: form.certificateTemplateId,
        previewImage: form.previewImage,
        isFree: form.isFree,
        price: form.isFree ? 0 : form.price,
        discountPrice: form.discountPrice,
        relatedCourseId: form.relatedCourseId,
        metaKeywords: form.metaKeywords,
        metaDescription: form.metaDescription,
      });
      if (courseId) await api(`/learning/courses/${courseId}`, { method: "PATCH", body });
      else await api("/learning/courses", { method: "POST", body });
      router.push("/admin/lms/courses");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the course.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page sec-page uc-page ac-page">
      <div className="aq-top">
        <h1>{courseId ? "Edit Course" : "Add Course"}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Add Course</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <form className="aq-card ac-card os-card" onSubmit={(event) => void onSave(event)}>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="ac-block">
          <span className="vb-label">Drip Content</span>
          {yesNo(form.dripContent, (value) => pick("dripContent", value), "drip")}
        </div>
        <div className="aq-grid-2">
          <label>
            <span className="vb-label">Assign Teacher</span>
            <select className={control} value={form.instructorId} onChange={(event) => pick("instructorId", event.target.value)}>
              <option value="">Select Teacher</option>
              {staff.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Assistant Teacher</span>
            <select className={control} value={form.assistantTeacherId} onChange={(event) => pick("assistantTeacherId", event.target.value)}>
              <option value="">Select</option>
              {staff.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          <span className="vb-label">
            Title <i>*</i>
          </span>
          <input className={control} value={form.title} onChange={(event) => pick("title", event.target.value)} required />
        </label>
        <label>
          <span className="vb-label">Prerequisites</span>
          <RichText value={form.prerequisites} onChange={(value) => pick("prerequisites", value)} />
        </label>
        <label>
          <span className="vb-label">Overview</span>
          <RichText value={form.overview} onChange={(value) => pick("overview", value)} />
        </label>
        <label>
          <span className="vb-label">Description</span>
          <RichText value={form.description} onChange={(value) => pick("description", value)} minHeight={160} />
        </label>
        <div className="gc-grid">
          <label>
            <span className="vb-label">
              Course Category <i>*</i>
            </span>
            <select className={control} value={form.categoryId} onChange={(event) => pick("categoryId", event.target.value)}>
              <option value="">Course Category*</option>
              {categories.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          {categories.length ? null : (
            <label>
              <span className="vb-label">
                New Category <i>*</i>
              </span>
              <input className={control} value={form.categoryName} onChange={(event) => pick("categoryName", event.target.value)} />
            </label>
          )}
          <label>
            <span className="vb-label">Select SubCategory</span>
            <select className={control} value={form.subcategoryId} onChange={(event) => pick("subcategoryId", event.target.value)}>
              <option value="">Select SubCategory</option>
              {subOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Class</span>
            <select className={control} value={form.classId} onChange={(event) => pick("classId", event.target.value)}>
              <option value="">Select Class</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Section</span>
            <select className={control} value={form.sectionId} onChange={(event) => pick("sectionId", event.target.value)}>
              <option value="">Select Section</option>
              {sectionOptions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Subject</span>
            <select className={control} value={form.subjectId} onChange={(event) => pick("subjectId", event.target.value)}>
              <option value="">Select Subject</option>
              {subjects.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">
              Mode of Delivery <i>*</i>
            </span>
            <select className={control} value={form.modeOfDelivery} onChange={(event) => pick("modeOfDelivery", event.target.value)} required>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </label>
          <label>
            <span className="vb-label">Level</span>
            <select className={control} value={form.level} onChange={(event) => pick("level", event.target.value)}>
              <option value="">Select Level</option>
              {levels.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <div className="ac-block">
            <span className="vb-label">Complete Course Sequence</span>
            {yesNo(form.completeSequence, (value) => pick("completeSequence", value), "sequence")}
          </div>
          <label>
            <span className="vb-label">View Scope</span>
            <select className={control} value={form.viewScope} onChange={(event) => pick("viewScope", event.target.value)}>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </label>
          <label>
            <span className="vb-label">Duration (LMS in_minute)</span>
            <input
              className={control}
              value={form.durationMinutes ?? ""}
              onChange={(event) => pick("durationMinutes", event.target.value ? Number(event.target.value) : null)}
            />
          </label>
          <label>
            <span className="vb-label">Certificate</span>
            <select className={control} value={form.certificateTemplateId} onChange={(event) => pick("certificateTemplateId", event.target.value)}>
              <option value="">Certificate</option>
              {certificates.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="vb-label">Preview Image</span>
            <div className="vb-file">
              <span>{form.previewImage ? "Image selected" : "Preview Image"}</span>
              <label className="vb-browse">
                Browse
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void onFile(event.target.files?.[0])} />
              </label>
            </div>
          </div>
        </div>
        <label className="ac-free">
          <span className={`clist-switch${form.isFree ? " is-on" : ""}`} onClick={() => pick("isFree", !form.isFree)} />
          This course is a free course
        </label>
        <div className="aq-grid-2">
          <label>
            <span className="vb-label">
              Price {form.isFree ? null : <i>*</i>}
            </span>
            <input className={control} value={form.price} onChange={(event) => pick("price", event.target.value)} required={!form.isFree} disabled={form.isFree} />
          </label>
          <label>
            <span className="vb-label">Discount Price</span>
            <input className={control} value={form.discountPrice} onChange={(event) => pick("discountPrice", event.target.value)} disabled={form.isFree} />
          </label>
        </div>
        <label>
          <span className="vb-label">Related Course</span>
          <select className={control} value={form.relatedCourseId} onChange={(event) => pick("relatedCourseId", event.target.value)}>
            <option value="">Select</option>
            {courses.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="vb-label">Meta Keywords</span>
          <input className={control} value={form.metaKeywords} onChange={(event) => pick("metaKeywords", event.target.value)} />
        </label>
        <label>
          <span className="vb-label">Meta Description</span>
          <textarea className={`${control} vb-textarea`} rows={4} value={form.metaDescription} onChange={(event) => pick("metaDescription", event.target.value)} />
        </label>
        <div className="ac-save">
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Add Course"}
          </button>
        </div>
      </form>
    </section>
  );
}
