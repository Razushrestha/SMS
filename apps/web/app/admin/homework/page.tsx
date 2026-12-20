"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ChildPicker } from "@/components/child-picker";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { SearchSelect } from "@/components/search-select";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api, type Institute } from "@/lib/api";
import { today } from "@/lib/dates";
import {
  HOMEWORK_PAGE_SIZE,
  createdByLabel,
  emptyHomeworkForm,
  encodeHomeworkFile,
  exportHomework,
  formFromHomework,
  homeworkQuery,
  searchHomework,
  sortHomework,
  type HomeworkFilters,
  type HomeworkForm,
  type HomeworkRow,
  type HomeworkSort,
  type HomeworkSubject,
} from "@/lib/homework";
import { usePortalStudent } from "@/lib/portal-student";
import { materialPrettyDate } from "@/lib/study-materials";

export default function HomeworkPage() {
  const router = useRouter();
  const search = useSearchParams();
  const view = search.get("view") === "list" || search.get("view") === "report" ? search.get("view") : "add";
  const fileRef = useRef<HTMLInputElement>(null);
  const { ready, isPortal: isStudent, isParent, me, children, setMe, error: portalError } = usePortalStudent();
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<HomeworkSubject[]>([]);
  const [rows, setRows] = useState<HomeworkRow[]>([]);
  const [form, setForm] = useState<HomeworkForm>(emptyHomeworkForm);
  const [editing, setEditing] = useState<HomeworkRow | null>(null);
  const [criteriaClassId, setCriteriaClassId] = useState("");
  const [criteriaSubjectId, setCriteriaSubjectId] = useState("");
  const [criteriaSectionId, setCriteriaSectionId] = useState("");
  const [criteriaDate, setCriteriaDate] = useState(today());
  const [criteriaSubjects, setCriteriaSubjects] = useState<HomeworkSubject[]>([]);
  const [reportReady, setReportReady] = useState(false);
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<{ name: string; data: string } | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<HomeworkSort>("homeworkDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  async function load(filters?: HomeworkFilters) {
    setRows(await api<HomeworkRow[]>(homeworkQuery(filters)));
  }

  useEffect(() => {
    if (!ready) return;
    if (isStudent) {
      if (!me) return;
      Promise.all([
        load({ classId: me.classId }),
        api<{ institute: Institute }>("/institute").then((profile) => setInstitute(profile.institute)),
      ]).catch((err: Error) => setError(err.message));
      return;
    }
    Promise.all([api<ClassOption[]>("/classes"), api<SectionOption[]>("/sections")])
      .then(([rooms, sectionRows]) => {
        setClasses(rooms.map((row) => ({ ...row, sections: row.sections ?? [] })));
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message));
    if (view === "list") {
      load().catch((err: Error) => setError(err.message));
    }
  }, [ready, isStudent, me, view]);

  useEffect(() => {
    if (!form.classId) {
      setSubjects([]);
      return;
    }
    api<HomeworkSubject[]>(`/subjects?classId=${form.classId}`).then(setSubjects).catch((err: Error) => setError(err.message));
  }, [form.classId]);

  useEffect(() => {
    if (!criteriaClassId) {
      setCriteriaSubjects([]);
      return;
    }
    api<HomeworkSubject[]>(`/subjects?classId=${criteriaClassId}`).then(setCriteriaSubjects).catch((err: Error) => setError(err.message));
  }, [criteriaClassId]);

  const sectionOptions = form.classId ? sectionsForClass(classes, form.classId, sections) : [];
  const criteriaSectionOptions = criteriaClassId ? sectionsForClass(classes, criteriaClassId, sections) : [];
  const filtered = useMemo(
    () => sortHomework(searchHomework(rows, quick), sortKey, sortDir),
    [rows, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / HOMEWORK_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * HOMEWORK_PAGE_SIZE, page * HOMEWORK_PAGE_SIZE);

  function pick<K extends keyof HomeworkForm>(key: K, value: string) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "classId") {
        next.sectionId = "";
        next.subjectId = "";
      }
      return next;
    });
  }

  function toggleSort(key: HomeworkSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "homeworkDate" || key === "submissionDate" || key === "evaluationDate" ? "desc" : "asc");
    }
  }

  function sortHead(key: HomeworkSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  function currentFilters(): HomeworkFilters | undefined {
    if (!criteriaClassId) return undefined;
    return {
      classId: criteriaClassId,
      subjectId: criteriaSubjectId || undefined,
      sectionId: criteriaSectionId || undefined,
      date: view === "report" ? criteriaDate || undefined : undefined,
    };
  }

  function beginEdit(row: HomeworkRow) {
    setEditing(row);
    setForm(formFromHomework(row));
    setFile(null);
    setMenuId(null);
    router.push("/admin/homework?view=add");
  }

  async function onSearchList(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setPage(1);
    try {
      if (!criteriaClassId) throw new Error("Select a class");
      await load(currentFilters());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not search homework");
    } finally {
      setBusy(false);
    }
  }

  async function onSearchReport(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setPage(1);
    try {
      if (!criteriaClassId) throw new Error("Select a class");
      if (!criteriaSubjectId) throw new Error("Select a subject");
      if (!criteriaSectionId) throw new Error("Select a section");
      await load({
        classId: criteriaClassId,
        subjectId: criteriaSubjectId,
        sectionId: criteriaSectionId,
        date: criteriaDate || undefined,
      });
      setReportReady(true);
    } catch (err) {
      setReportReady(false);
      setError(err instanceof Error ? err.message : "Could not search homework");
    } finally {
      setBusy(false);
    }
  }

  async function onFile(selected: File | undefined) {
    setError("");
    if (!selected) {
      setFile(null);
      return;
    }
    const encoded = await encodeHomeworkFile(selected);
    if ("error" in encoded) {
      setFile(null);
      setError(encoded.error ?? "Could not encode the file.");
      return;
    }
    setFile(encoded);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!form.classId) throw new Error("Select a class");
      if (!form.subjectId) throw new Error("Select a subject");
      if (!form.sectionId) throw new Error("Select a section");
      if (form.marks === "" || Number(form.marks) < 0) throw new Error("Enter marks");
      const body = {
        date: form.date,
        submissionDate: form.submissionDate,
        marks: Number(form.marks),
        classId: form.classId,
        sectionId: form.sectionId,
        subjectId: form.subjectId,
        detail: form.detail,
        attachmentName: file?.name,
        attachmentData: file?.data,
      };
      if (editing) await api(`/learning/homework/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/learning/homework", { method: "POST", body: JSON.stringify(body) });
      setForm(emptyHomeworkForm());
      setEditing(null);
      setFile(null);
      if (view === "list" || criteriaClassId) await load(currentFilters());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the assignment");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setMenuId(null);
    if (!confirm("Are you sure to Delete?")) return;
    await api(`/learning/homework/${id}`, { method: "DELETE" });
    await load(currentFilters());
    if (editing?.id === id) {
      setEditing(null);
      setForm(emptyHomeworkForm());
    }
  }

  async function evaluate(row: HomeworkRow, evaluationDate: string | null) {
    setMenuId(null);
    setError("");
    try {
      await api(`/learning/homework/${row.id}/evaluate`, { method: "PATCH", body: JSON.stringify({ evaluationDate }) });
      await load(currentFilters());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update evaluation");
    }
  }

  async function openFile(row: HomeworkRow) {
    setMenuId(null);
    const fileRow = await api<{ name: string | null; data: string }>(`/learning/homework/${row.id}/file`);
    const link = document.createElement("a");
    link.href = fileRow.data;
    link.download = fileRow.name || row.attachmentName || "homework";
    link.click();
  }

  const heading = view === "report" ? "Homework Report" : view === "list" ? "Homework List" : editing ? "Edit HomeWork" : "Add HomeWork";

  const tablePager = (
    <div className="aq-pager">
      <span>
        Showing {filtered.length === 0 ? 0 : (page - 1) * HOMEWORK_PAGE_SIZE + 1} to {Math.min(page * HOMEWORK_PAGE_SIZE, filtered.length)} of{" "}
        {filtered.length} entries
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
  );

  if (isStudent) {
    return (
      <PageChrome icon="fa-light fa-book" crumbs={[{ label: isParent ? "Homework" : "Home Assignments" }]}>
        <div className="print:hidden">
          <StudentPanelHead title={isParent ? "Homework" : "Home Assignments"} hint={`Homework for ${me?.className ?? "your class"}.`} />
          {isParent ? <ChildPicker options={children} selected={me} onSelect={setMe} /> : null}
          {error || portalError ? <p className="mb-3 text-sm text-red-600">{error || portalError}</p> : null}
        </div>
        {rows.length === 0 ? (
          <div className="esk-empty">
            <div>
              <i className="fa-light fa-book" />
            </div>
            <h5>No Homework Yet</h5>
            <p>Assignments for {me?.className ?? "your class"} will show here.</p>
          </div>
        ) : (
          <article className="esk-report-doc">
            <header className="esk-letter-head">
              {institute?.logoUrl ? <img alt="" src={institute.logoUrl} /> : <i className="fa-light fa-book text-2xl text-[var(--esk-purple)]" />}
              <div>
                <h2>Homework</h2>
                <p>
                  {institute?.name ?? "School"} · {me?.name} · {me?.className}
                </p>
              </div>
            </header>
            <table className="esk-receipt-table">
              <thead>
                <tr>
                  <th>Homework Date</th>
                  <th>Submission Date</th>
                  <th>Subject</th>
                  <th>Marks</th>
                  <th>Assignment</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{materialPrettyDate(row.homeworkDate)}</td>
                    <td>{materialPrettyDate(row.submissionDate)}</td>
                    <td>{row.subjectName}</td>
                    <td>{row.marks}</td>
                    <td>
                      {row.detail}
                      {row.attachmentName ? (
                        <div>
                          <button className="bp-link" type="button" onClick={() => void openFile(row)}>
                            {row.attachmentName}
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        )}
      </PageChrome>
    );
  }

  return (
    <section className="vb-page sec-page hw-page">
      <div className="aq-top">
        <h1>{heading}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>HomeWork</span>
          <span>|</span>
          <strong>{heading}</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className={view === "add" ? "hw-add" : "hw-list-wrap"}>
        {view === "add" ? (
          <form className="sa-card hw-form" onSubmit={(event) => void onSave(event)}>
            <div className="sa-toolbar">
              <h2>{editing ? "Edit HomeWork" : "Add HomeWork"}</h2>
            </div>
            <div className="hw-fields">
              <label className="sa-field">
                <span>
                  Class <i>*</i>
                </span>
                <SearchSelect
                  value={form.classId}
                  onChange={(value) => pick("classId", value)}
                  options={classes.map((row) => ({ value: row.id, label: row.name }))}
                  placeholder="Select Class *"
                  heading="Select Class"
                />
              </label>
              <label className="sa-field">
                <span>
                  Subject <i>*</i>
                </span>
                <SearchSelect
                  value={form.subjectId}
                  onChange={(value) => pick("subjectId", value)}
                  options={subjects.map((row) => ({ value: row.id, label: row.name }))}
                  placeholder={form.classId ? "Select Subjects *" : "Select Class first"}
                  heading="Select Subject"
                />
              </label>
              <label className="sa-field">
                <span>
                  Section <i>*</i>
                </span>
                <SearchSelect
                  value={form.sectionId}
                  onChange={(value) => pick("sectionId", value)}
                  options={sectionOptions.map((row) => ({ value: row.id, label: row.name }))}
                  placeholder={form.classId ? "Select Section *" : "Select Class first"}
                  heading="Select Section"
                />
              </label>
              <label className="sa-field">
                <span>
                  Homework Date <i>*</i>
                </span>
                <input type="date" value={form.date} onChange={(event) => pick("date", event.target.value)} required />
              </label>
              <label className="sa-field">
                <span>
                  Submission Date <i>*</i>
                </span>
                <input
                  type="date"
                  value={form.submissionDate}
                  min={form.date}
                  onChange={(event) => pick("submissionDate", event.target.value)}
                  required
                />
              </label>
              <label className="sa-field">
                <span>
                  Marks <i>*</i>
                </span>
                <input type="number" min={0} step={1} value={form.marks} onChange={(event) => pick("marks", event.target.value)} required />
              </label>
              <label className="sa-field sa-span-2 hw-attach">
                <span>Attach File</span>
                <span className="sa-file">
                  <em>{file?.name || (editing?.attachmentName ? editing.attachmentName : "Attach File")}</em>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.gif,.webp,.pdf"
                    onChange={(event) => void onFile(event.target.files?.[0])}
                  />
                  <button type="button" onClick={() => fileRef.current?.click()}>
                    Browse
                  </button>
                </span>
              </label>
              <label className="sa-field sa-span-2 hw-desc">
                <span>
                  Description <i>*</i>
                </span>
                <textarea value={form.detail} onChange={(event) => pick("detail", event.target.value)} required rows={5} />
              </label>
            </div>
            <div className="hw-save">
              <button className="sa-save" type="submit" disabled={busy}>
                <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update HomeWork" : "Save HomeWork"}
              </button>
            </div>
          </form>
        ) : null}

        {view === "list" ? (
          <>
            <form className="sa-card ms-criteria hw-criteria print:hidden" onSubmit={(event) => void onSearchList(event)}>
              <div className="sa-toolbar">
                <h2>Select Criteria</h2>
                <Link className="sa-add" href="/admin/homework?view=add">
                  <i className="fa-solid fa-plus" /> Add Homework
                </Link>
              </div>
              <Link className="os-fab" href="/admin" title="Dashboard">
                <i className="fa-solid fa-house" />
              </Link>
              <div className="hw-list-filters">
                <label className="sa-field">
                  <span>
                    Class <i>*</i>
                  </span>
                  <SearchSelect
                    value={criteriaClassId}
                    onChange={(value) => {
                      setCriteriaClassId(value);
                      setCriteriaSubjectId("");
                      setCriteriaSectionId("");
                    }}
                    options={classes.map((row) => ({ value: row.id, label: row.name }))}
                    placeholder="Select Class *"
                    heading="Select Class"
                  />
                </label>
                <label className="sa-field">
                  <span>Subject</span>
                  <SearchSelect
                    value={criteriaSubjectId}
                    onChange={setCriteriaSubjectId}
                    options={criteriaSubjects.map((row) => ({ value: row.id, label: row.name }))}
                    placeholder={criteriaClassId ? "Select Subjects" : "Select Class first"}
                    heading="Select Subject"
                  />
                </label>
                <label className="sa-field">
                  <span>Section</span>
                  <SearchSelect
                    value={criteriaSectionId}
                    onChange={setCriteriaSectionId}
                    options={criteriaSectionOptions.map((row) => ({ value: row.id, label: row.name }))}
                    placeholder={criteriaClassId ? "Select Section" : "Select Class first"}
                    heading="Select Section"
                  />
                </label>
              </div>
              <div className="ms-search">
                <button className="sa-save" type="submit" disabled={busy}>
                  <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
                </button>
              </div>
            </form>

            <div className="vb-list aq-card sec-list sm-list ms-list hw-list">
              <div className="sm-list-head print:hidden">
                <h2>Homework List</h2>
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
                  <button type="button" title="Copy" onClick={() => exportHomework(filtered, "copy", "homework-list")}>
                    <i className="fa-light fa-copy" />
                  </button>
                  <button type="button" title="Excel" onClick={() => exportHomework(filtered, "excel", "homework-list")}>
                    <i className="fa-light fa-file-excel" />
                  </button>
                  <button type="button" title="CSV" onClick={() => exportHomework(filtered, "csv", "homework-list")}>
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
                      <th>{sortHead("sl", "SI")}</th>
                      <th>{sortHead("class", "Class")}</th>
                      <th>{sortHead("section", "Section")}</th>
                      <th>{sortHead("subject", "Subject")}</th>
                      <th>{sortHead("marks", "Marks")}</th>
                      <th>{sortHead("homeworkDate", "Homework Date")}</th>
                      <th>{sortHead("submissionDate", "Submission Date")}</th>
                      <th>{sortHead("evaluationDate", "Evaluation Date")}</th>
                      <th>{sortHead("createdBy", "Created By")}</th>
                      <th>
                        <span className="sec-sort">
                          Action <i className="fa-solid fa-sort" />
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.length === 0 ? (
                      <tr>
                        <td colSpan={10}>No Data Available in Table</td>
                      </tr>
                    ) : (
                      visible.map((row, index) => (
                        <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                          <td>{(page - 1) * HOMEWORK_PAGE_SIZE + index + 1}</td>
                          <td>{row.className}</td>
                          <td>{row.sectionName || ""}</td>
                          <td>{row.subjectName}</td>
                          <td>{row.marks}</td>
                          <td>{materialPrettyDate(row.homeworkDate)}</td>
                          <td>{materialPrettyDate(row.submissionDate)}</td>
                          <td>{row.evaluationDate ? materialPrettyDate(row.evaluationDate) : "-"}</td>
                          <td>{createdByLabel(row.teacherName)}</td>
                          <td>
                            <div className="sec-pick">
                              <button
                                className="cl-select"
                                type="button"
                                onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}
                              >
                                Select <i className="fa-solid fa-chevron-down" />
                              </button>
                              {menuId === row.id ? (
                                <div className="sec-menu">
                                  <button type="button" onClick={() => beginEdit(row)}>
                                    Edit
                                  </button>
                                  {row.attachmentName ? (
                                    <button type="button" onClick={() => void openFile(row)}>
                                      Download
                                    </button>
                                  ) : null}
                                  <button type="button" onClick={() => void evaluate(row, today())}>
                                    Evaluate
                                  </button>
                                  {row.evaluationDate ? (
                                    <button type="button" onClick={() => void evaluate(row, null)}>
                                      Clear evaluation
                                    </button>
                                  ) : null}
                                  <button type="button" onClick={() => void remove(row.id)}>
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
              {tablePager}
            </div>
          </>
        ) : null}

        {view === "report" ? (
          <>
            <form className="sa-card ms-criteria hw-criteria hw-report-criteria print:hidden" onSubmit={(event) => void onSearchReport(event)}>
              <div className="sa-toolbar">
                <h2>Select Criteria</h2>
              </div>
              <Link className="os-fab" href="/admin" title="Dashboard">
                <i className="fa-solid fa-house" />
              </Link>
              <div className="hw-report-filters">
                <label className="sa-field">
                  <span>
                    Class <i>*</i>
                  </span>
                  <SearchSelect
                    value={criteriaClassId}
                    onChange={(value) => {
                      setCriteriaClassId(value);
                      setCriteriaSubjectId("");
                      setCriteriaSectionId("");
                      setReportReady(false);
                    }}
                    options={classes.map((row) => ({ value: row.id, label: row.name }))}
                    placeholder="Select Class *"
                    heading="Select Class"
                  />
                </label>
                <label className="sa-field">
                  <span>
                    Subject <i>*</i>
                  </span>
                  <SearchSelect
                    value={criteriaSubjectId}
                    onChange={(value) => {
                      setCriteriaSubjectId(value);
                      setReportReady(false);
                    }}
                    options={criteriaSubjects.map((row) => ({ value: row.id, label: row.name }))}
                    placeholder={criteriaClassId ? "Select Subjects *" : "Select Class first"}
                    heading="Select Subject"
                  />
                </label>
                <label className="sa-field">
                  <span>
                    Section <i>*</i>
                  </span>
                  <SearchSelect
                    value={criteriaSectionId}
                    onChange={(value) => {
                      setCriteriaSectionId(value);
                      setReportReady(false);
                    }}
                    options={criteriaSectionOptions.map((row) => ({ value: row.id, label: row.name }))}
                    placeholder={criteriaClassId ? "Select Section *" : "Select Class first"}
                    heading="Select Section"
                  />
                </label>
                <label className="sa-field">
                  <span>Homework Date</span>
                  <input type="date" value={criteriaDate} onChange={(event) => setCriteriaDate(event.target.value)} />
                </label>
              </div>
              <div className="ms-search">
                <button className="sa-save" type="submit" disabled={busy}>
                  <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
                </button>
              </div>
            </form>

            {reportReady ? (
              <div className="vb-list aq-card sec-list sm-list ms-list hw-list">
                <div className="sm-list-head print:hidden">
                  <h2>Homework Report</h2>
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
                    <button type="button" title="Copy" onClick={() => exportHomework(filtered, "copy", "homework-report")}>
                      <i className="fa-light fa-copy" />
                    </button>
                    <button type="button" title="Excel" onClick={() => exportHomework(filtered, "excel", "homework-report")}>
                      <i className="fa-light fa-file-excel" />
                    </button>
                    <button type="button" title="CSV" onClick={() => exportHomework(filtered, "csv", "homework-report")}>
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
                        <th>{sortHead("sl", "SI")}</th>
                        <th>{sortHead("class", "Class")}</th>
                        <th>{sortHead("section", "Section")}</th>
                        <th>{sortHead("subject", "Subject")}</th>
                        <th>{sortHead("marks", "Marks")}</th>
                        <th>{sortHead("homeworkDate", "Homework Date")}</th>
                        <th>{sortHead("submissionDate", "Submission Date")}</th>
                        <th>{sortHead("evaluationDate", "Evaluation Date")}</th>
                        <th>{sortHead("createdBy", "Created By")}</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.length === 0 ? (
                        <tr>
                          <td colSpan={10}>No Data Available in Table</td>
                        </tr>
                      ) : (
                        visible.map((row, index) => (
                          <tr key={row.id}>
                            <td>{(page - 1) * HOMEWORK_PAGE_SIZE + index + 1}</td>
                            <td>{row.className}</td>
                            <td>{row.sectionName || ""}</td>
                            <td>{row.subjectName}</td>
                            <td>{row.marks}</td>
                            <td>{materialPrettyDate(row.homeworkDate)}</td>
                            <td>{materialPrettyDate(row.submissionDate)}</td>
                            <td>{row.evaluationDate ? materialPrettyDate(row.evaluationDate) : "-"}</td>
                            <td>{createdByLabel(row.teacherName)}</td>
                            <td>{row.detail}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {tablePager}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
