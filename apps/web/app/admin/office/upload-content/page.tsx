"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import {
  encodeMaterialFile,
  MATERIAL_FILE_HINT,
  MATERIAL_KINDS,
  materialAudience,
  materialAudienceLabel,
  materialClassLabel,
  materialCsv,
  materialKindLabel,
  materialPrettyDate,
  openMaterialFile,
  type MaterialAudience,
  type MaterialKind,
  type MaterialRow,
} from "@/lib/study-materials";

const PAGE_SIZE = 10;
const emptyForm = {
  title: "",
  kind: "" as "" | MaterialKind,
  availableFor: "admin" as MaterialAudience,
  classId: "",
  sectionId: "",
  postedDate: today(),
  description: "",
  sourceUrl: "",
  fileName: "",
  fileData: "",
};

function UploadContentPage() {
  const router = useRouter();
  const editId = useSearchParams().get("id");
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [rows, setRows] = useState<MaterialRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<MaterialRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<"title" | "type" | "date" | "available" | "class">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [classOpen, setClassOpen] = useState(false);
  const [sectionOpen, setSectionOpen] = useState(false);
  const [classQuery, setClassQuery] = useState("");
  const [sectionQuery, setSectionQuery] = useState("");

  async function load() {
    setRows(await api<MaterialRow[]>("/learning/materials"));
  }

  useEffect(() => {
    Promise.all([api<ClassOption[]>("/classes"), api<SectionOption[]>("/sections"), load()])
      .then(([classRows, sectionRows]) => {
        setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const studentMode = form.availableFor === "student";
  const classLocked = form.availableFor === "all_classes";
  const sectionOptions = form.classId ? sectionsForClass(classes, form.classId, sections) : [];
  const classChoices = useMemo(() => {
    const needle = classQuery.trim().toLowerCase();
    if (!needle) return classes;
    return classes.filter((row) => row.name.toLowerCase().includes(needle));
  }, [classes, classQuery]);
  const sectionChoices = useMemo(() => {
    const needle = sectionQuery.trim().toLowerCase();
    if (!needle) return sectionOptions;
    return sectionOptions.filter((row) => row.name.toLowerCase().includes(needle));
  }, [sectionOptions, sectionQuery]);
  const selectedClass = classes.find((row) => row.id === form.classId);
  const selectedSection = sectionOptions.find((row) => row.id === form.sectionId);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = (needle
      ? rows.filter((row) =>
          `${row.title} ${materialKindLabel(row.kind)} ${materialAudienceLabel(row.availableFor)} ${row.className ?? ""} ${row.sectionName ?? ""}`.toLowerCase().includes(needle),
        )
      : rows.slice()
    ).sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "type") return materialKindLabel(a.kind).localeCompare(materialKindLabel(b.kind)) * dir;
      if (sortKey === "date") return a.postedDate.localeCompare(b.postedDate) * dir;
      if (sortKey === "available") return materialAudienceLabel(a.availableFor).localeCompare(materialAudienceLabel(b.availableFor)) * dir;
      if (sortKey === "class") return `${a.className ?? ""} ${a.sectionName ?? ""}`.localeCompare(`${b.className ?? ""} ${b.sectionName ?? ""}`) * dir;
      return a.title.localeCompare(b.title) * dir;
    });
    return list;
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function pick<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") {
        next.sectionId = "";
        setSectionOpen(false);
        setSectionQuery("");
      }
      if (key === "availableFor" && value === "all_classes") {
        next.classId = "";
        next.sectionId = "";
        setClassOpen(false);
        setSectionOpen(false);
      }
      return next;
    });
  }

  function toggleSort(key: typeof sortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "date" ? "desc" : "asc");
    }
  }

  function resetForm() {
    setEditing(null);
    setForm({ ...emptyForm, postedDate: today() });
    if (editId) router.replace("/admin/office/upload-content");
  }

  useEffect(() => {
    if (!editId || !rows.length) return;
    const row = rows.find((item) => item.id === editId);
    if (row) editItem(row);
  }, [editId, rows]);

  async function onFile(file: File | undefined) {
    if (!file) {
      pick("fileName", "");
      pick("fileData", "");
      return;
    }
    const encoded = await encodeMaterialFile(file);
    if ("error" in encoded) {
      setError(encoded.error ?? "Could not encode the file.");
      return;
    }
    setError("");
    setForm((current) => ({ ...current, ...encoded }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!isSchoolTitle(form.title)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    if (!form.kind) {
      setError("Content type is required");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        kind: form.kind,
        title: form.title.trim(),
        description: form.description.trim() || null,
        availableFor: form.availableFor,
        postedDate: form.postedDate,
        classId: classLocked ? null : form.classId || null,
        sectionId: classLocked ? null : form.sectionId || null,
        sourceUrl: form.sourceUrl.trim() || null,
      };
      if (form.fileData) {
        body.fileName = form.fileName;
        body.fileData = form.fileData;
      }
      if (editing) await api(`/learning/materials/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/learning/materials", { method: "POST", body: JSON.stringify(body) });
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the file.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: MaterialRow) {
    setEditing(row);
    setForm({
      title: row.title,
      kind: row.kind,
      availableFor: materialAudience(row.availableFor),
      classId: row.classId ?? "",
      sectionId: row.sectionId ?? "",
      postedDate: row.postedDate?.slice(0, 10) || today(),
      description: row.description ?? "",
      sourceUrl: row.sourceUrl ?? "",
      fileName: row.fileName ?? "",
      fileData: "",
    });
    setMenuId(null);
  }

  async function downloadItem(row: MaterialRow) {
    setMenuId(null);
    try {
      await openMaterialFile(row);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download the file.");
    }
  }

  async function deleteItem(row: MaterialRow) {
    setMenuId(null);
    if (!confirm(`Delete ${row.title}?`)) return;
    setError("");
    try {
      await api(`/learning/materials/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the file.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Content Title", "Type", "Date", "Available For", "Class(Section)"],
        ...filtered.map((row, index) => [
          String(index + 1),
          row.title,
          materialKindLabel(row.kind),
          materialPrettyDate(row.postedDate),
          materialAudienceLabel(row.availableFor),
          materialClassLabel(row, true),
        ]),
      ],
      format,
      "upload-content",
    );
  }

  return (
    <section className="vb-page sec-page uc-page">
      <div className="aq-top">
        <h1>Upload Content List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Study Material</span>
          <span>|</span>
          <strong>Upload Content List</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" onSubmit={(event) => void onSave(event)}>
          <h2>Upload Content</h2>
          <label>
            <span className="vb-label">
              Content Title <i>*</i>
            </span>
            <input className={control} value={form.title} onChange={(event) => pick("title", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">
              Content Type <i>*</i>
            </span>
            <select className={control} value={form.kind} onChange={(event) => pick("kind", event.target.value as MaterialKind)} required>
              <option value="">Content Type</option>
              {MATERIAL_KINDS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="cl-sections">
            <legend className="vb-label">
              Available For <i>*</i>
            </legend>
            <div className="vb-radios">
              <label>
                <input
                  type="radio"
                  name="availableFor"
                  checked={form.availableFor === "admin"}
                  onChange={() => pick("availableFor", "admin")}
                />
                All Admin
              </label>
              <label>
                <input
                  type="radio"
                  name="availableFor"
                  checked={form.availableFor === "student"}
                  onChange={() => pick("availableFor", "student")}
                />
                Student
              </label>
              <label className={form.availableFor === "student" || form.availableFor === "all_classes" ? undefined : "is-off"}>
                <input
                  type="radio"
                  name="availableFor"
                  checked={form.availableFor === "all_classes"}
                  disabled={form.availableFor !== "student" && form.availableFor !== "all_classes"}
                  onChange={() => pick("availableFor", "all_classes")}
                />
                Available for all classes
              </label>
            </div>
          </fieldset>
          <label>
            <span className="vb-label">
              Class {studentMode ? <i>*</i> : null}
            </span>
            <div className="as-search">
              <button
                className={`${control} as-search-btn`}
                type="button"
                disabled={classLocked}
                onClick={() => {
                  setSectionOpen(false);
                  setClassOpen((open) => !open);
                }}
              >
                <span>{selectedClass?.name || "Select Class"}</span>
                <i className={`fa-solid fa-chevron-${classOpen ? "up" : "down"}`} />
              </button>
              {classOpen && !classLocked ? (
                <div className="as-search-panel os-subject-panel">
                  <input
                    value={classQuery}
                    onChange={(event) => setClassQuery(event.target.value)}
                    placeholder="Search class..."
                    autoFocus
                  />
                  {classChoices.length ? (
                    classChoices.map((row) => (
                      <button
                        key={row.id}
                        className={form.classId === row.id ? "is-on" : undefined}
                        type="button"
                        onClick={() => {
                          pick("classId", row.id);
                          setClassOpen(false);
                          setClassQuery("");
                        }}
                      >
                        {row.name}
                      </button>
                    ))
                  ) : (
                    <p className="os-subject-empty">{classes.length === 0 ? "No classes found." : "No class matches that search."}</p>
                  )}
                </div>
              ) : null}
            </div>
          </label>
          <label>
            <span className="vb-label">Section</span>
            <div className="as-search">
              <button
                className={`${control} as-search-btn`}
                type="button"
                disabled={classLocked || !form.classId}
                onClick={() => {
                  setClassOpen(false);
                  setSectionOpen((open) => !open);
                }}
              >
                <span>{selectedSection?.name || "Select Section"}</span>
                <i className={`fa-solid fa-chevron-${sectionOpen ? "up" : "down"}`} />
              </button>
              {sectionOpen && !classLocked && form.classId ? (
                <div className="as-search-panel os-subject-panel">
                  <input
                    value={sectionQuery}
                    onChange={(event) => setSectionQuery(event.target.value)}
                    placeholder="Search section..."
                    autoFocus
                  />
                  {sectionChoices.length ? (
                    sectionChoices.map((row) => (
                      <button
                        key={row.id}
                        className={form.sectionId === row.id ? "is-on" : undefined}
                        type="button"
                        onClick={() => {
                          pick("sectionId", row.id);
                          setSectionOpen(false);
                          setSectionQuery("");
                        }}
                      >
                        {row.name}
                      </button>
                    ))
                  ) : (
                    <p className="os-subject-empty">
                      {sectionOptions.length === 0 ? "No sections for this class." : "No section matches that search."}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </label>
          <label>
            <span className="vb-label">Date</span>
            <input className={control} type="date" value={form.postedDate} onChange={(event) => pick("postedDate", event.target.value)} required />
          </label>
          <label>
            <span className="vb-label">Description</span>
            <textarea className={`${control} vb-textarea`} value={form.description} onChange={(event) => pick("description", event.target.value)} rows={4} />
          </label>
          <label className="uc-plain">
            <span>Source URL</span>
            <input className={control} value={form.sourceUrl} onChange={(event) => pick("sourceUrl", event.target.value)} />
          </label>
          <div>
            <div className="vb-file">
              <span className="uc-file-name" title={form.fileName || undefined}>
                {form.fileName || "File"}
              </span>
              <label className="vb-browse">
                Browse
                <input type="file" accept=".jpg,.jpeg,.png,.pdf,.doc,.docx,.mp4,.mp3,.txt,image/jpeg,image/png" onChange={(event) => void onFile(event.target.files?.[0])} />
              </label>
            </div>
            <p className="uc-hint">{MATERIAL_FILE_HINT}</p>
          </div>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list">
          <div className="vb-list-head">
            <h2>Upload Content List</h2>
            <label className="aq-quick">
              <i className="fa-solid fa-magnifying-glass" />
              <input
                value={quick}
                onChange={(event) => {
                  setQuick(event.target.value);
                  setPage(1);
                }}
                placeholder="QUICK SEARCH"
              />
            </label>
            <div className="vb-exports">
              <button type="button" title="Copy" onClick={() => exportRows("copy")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportRows("excel")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportRows("csv")}>
                <i className="fa-light fa-file-csv" />
              </button>
              <button type="button" title="PDF" onClick={() => window.print()}>
                <i className="fa-light fa-file-pdf" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
              </button>
            </div>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> SL
                    </span>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("title")}>
                      <i className={`fa-solid fa-sort-${sortKey === "title" && sortDir === "asc" ? "up" : "down"}`} /> Content Title
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("type")}>
                      <i className={`fa-solid fa-sort-${sortKey === "type" && sortDir === "asc" ? "up" : "down"}`} /> Type
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("date")}>
                      <i className={`fa-solid fa-sort-${sortKey === "date" && sortDir === "asc" ? "up" : "down"}`} /> Date
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("available")}>
                      <i className={`fa-solid fa-sort-${sortKey === "available" && sortDir === "asc" ? "up" : "down"}`} /> Available For
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("class")}>
                      <i className={`fa-solid fa-sort-${sortKey === "class" && sortDir === "asc" ? "up" : "down"}`} /> Class(Section)
                    </button>
                  </th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                      <td>{row.title}</td>
                      <td>{materialKindLabel(row.kind)}</td>
                      <td>{materialPrettyDate(row.postedDate)}</td>
                      <td>{materialAudienceLabel(row.availableFor)}</td>
                      <td>{materialClassLabel(row, true)}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button type="button" onClick={() => editItem(row)}>
                                Edit
                              </button>
                              <button type="button" onClick={() => void downloadItem(row)}>
                                Download
                              </button>
                              <button type="button" onClick={() => void deleteItem(row)}>
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
              entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              <strong>{Math.min(page, pages)}</strong>
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function UploadContentRoute() {
  return (
    <Suspense fallback={null}>
      <UploadContentPage />
    </Suspense>
  );
}
