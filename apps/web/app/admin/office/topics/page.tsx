"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";
import { materialCsv } from "@/lib/study-materials";

type Option = { id: string; name: string };
type LessonOption = Option & { subjectId?: string | null; subjectName?: string | null };
type TopicRow = {
  id: string;
  name: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  lessonId: string;
  lessonName: string;
};

type SortKey = "class" | "section" | "subject" | "lesson" | "topic";
const PAGE_SIZE = 10;

function SuggestField({
  label,
  required,
  value,
  options,
  placeholder,
  disabled,
  empty,
  searchPlaceholder,
  onPick,
}: {
  label: string;
  required?: boolean;
  value: string;
  options: Option[];
  placeholder: string;
  disabled?: boolean;
  empty: string;
  searchPlaceholder: string;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((row) => row.id === value);
  const choices = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((row) => row.name.toLowerCase().includes(needle));
  }, [options, query]);
  return (
    <label>
      <span className="vb-label">
        {label} {required ? <i>*</i> : null}
      </span>
      <div className="as-search">
        <button className={`${control} as-search-btn`} type="button" disabled={disabled} onClick={() => setOpen((current) => !current)}>
          <span>{selected?.name || placeholder}</span>
          <i className={`fa-solid fa-chevron-${open ? "up" : "down"}`} />
        </button>
        {open && !disabled ? (
          <div className="as-search-panel os-subject-panel">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} autoFocus />
            {choices.length ? (
              choices.map((row) => (
                <button
                  key={row.id}
                  className={value === row.id ? "is-on" : undefined}
                  type="button"
                  onClick={() => {
                    onPick(row.id);
                    setOpen(false);
                    setQuery("");
                  }}
                >
                  {row.name}
                </button>
              ))
            ) : (
              <p className="os-subject-empty">{options.length === 0 ? empty : "No matches."}</p>
            )}
          </div>
        ) : null}
      </div>
    </label>
  );
}

export default function TopicsPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [lessons, setLessons] = useState<LessonOption[]>([]);
  const [rows, setRows] = useState<TopicRow[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [titles, setTitles] = useState([""]);
  const [editing, setEditing] = useState<TopicRow | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("class");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [menuId, setMenuId] = useState<string | null>(null);

  const sectionOptions = classId ? sectionsForClass(classes, classId, sections) : [];
  const selectedSubject = subjects.find((row) => row.id === subjectId);
  const lessonOptions = useMemo(() => {
    if (!subjectId) return [];
    const name = selectedSubject?.name.trim().toLowerCase();
    const matched = lessons.filter(
      (row) => row.subjectId === subjectId || Boolean(name && (row.subjectName ?? "").trim().toLowerCase() === name),
    );
    const seen = new Set<string>();
    return matched.filter((row) => {
      if (!row.id || seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
  }, [lessons, subjectId, selectedSubject]);

  async function load() {
    setRows(await api<TopicRow[]>("/learning/topics"));
  }

  useEffect(() => {
    Promise.all([api<ClassOption[]>("/classes"), api<SectionOption[]>("/sections"), load()])
      .then(([classRows, sectionRows]) => {
        setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
        setSections(sectionRows);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!classId) {
      setSubjects([]);
      return;
    }
    const catalog = api<Option[]>(`/subjects?classId=${encodeURIComponent(classId)}`);
    const assigned = sectionId
      ? api<Array<{ classSubjectId: string | null; name: string }>>(
          `/assigned-subjects?classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}`,
        )
      : Promise.resolve([]);
    Promise.all([catalog, assigned])
      .then(([classSubjects, assignedRows]) => {
        const byName = new Map(classSubjects.map((item) => [item.name.trim().toLowerCase(), item]));
        const fromSection = assignedRows
          .map((row) => {
            const match = byName.get(row.name.trim().toLowerCase());
            const id = row.classSubjectId || match?.id || "";
            return id ? { id, name: row.name } : null;
          })
          .filter((row): row is Option => Boolean(row));
        const seen = new Set<string>();
        const list: Option[] = [];
        for (const row of [...classSubjects, ...fromSection]) {
          if (!row.id || seen.has(row.id)) continue;
          seen.add(row.id);
          list.push(row);
        }
        setSubjects(list);
        setSubjectId((current) => (list.some((item) => item.id === current) ? current : ""));
      })
      .catch((err: Error) => setError(err.message));
  }, [classId, sectionId]);

  useEffect(() => {
    if (!classId) {
      setLessons([]);
      return;
    }
    api<LessonOption[]>(`/learning/lessons?classId=${encodeURIComponent(classId)}`)
      .then(setLessons)
      .catch((err: Error) => setError(err.message));
  }, [classId]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = (
      needle
        ? rows.filter((row) =>
            `${row.className} ${row.sectionName} ${row.subjectName} ${row.lessonName} ${row.name}`.toLowerCase().includes(needle),
          )
        : rows.slice()
    ).sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "section") return a.sectionName.localeCompare(b.sectionName) * dir;
      if (sortKey === "subject") return a.subjectName.localeCompare(b.subjectName) * dir;
      if (sortKey === "lesson") return a.lessonName.localeCompare(b.lessonName) * dir;
      if (sortKey === "topic") return a.name.localeCompare(b.name) * dir;
      return `${a.className} ${a.name}`.localeCompare(`${b.className} ${b.name}`) * dir;
    });
    return list;
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function resetForm() {
    setEditing(null);
    setClassId("");
    setSectionId("");
    setSubjectId("");
    setLessonId("");
    setTitles([""]);
  }

  function addTitle() {
    setTitles((current) => [...current, ""]);
  }

  function setTitle(index: number, value: string) {
    setTitles((current) => current.map((item, i) => (i === index ? value : item)));
  }

  function removeTitle(index: number) {
    setTitles((current) => (current.length === 1 ? [""] : current.filter((_, i) => i !== index)));
  }

  function pickClass(value: string) {
    setClassId(value);
    setSectionId("");
    setSubjectId("");
    setLessonId("");
  }

  function pickSection(value: string) {
    setSectionId(value);
    setLessonId("");
  }

  function pickSubject(value: string) {
    setSubjectId(value);
    setLessonId("");
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const names = titles.map((item) => item.trim()).filter(Boolean);
    if (!classId) {
      setError("Class is required");
      return;
    }
    if (!sectionId) {
      setError("Section is required");
      return;
    }
    if (!subjectId) {
      setError("Subject is required");
      return;
    }
    if (!lessonId) {
      setError("Lesson is required");
      return;
    }
    if (!names.length) {
      setError("Topic name is required");
      return;
    }
    if (names.some((name) => !isSchoolTitle(name))) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = { classId, sectionId, subjectId, lessonId };
      if (editing) {
        await api(`/learning/topics/${editing.id}`, { method: "PATCH", body: JSON.stringify({ ...payload, name: names[0] }) });
      } else {
        await api("/learning/topics", { method: "POST", body: JSON.stringify({ ...payload, names }) });
      }
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the topic.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: TopicRow) {
    setEditing(row);
    setClassId(row.classId);
    setSectionId(row.sectionId);
    setSubjectId(row.subjectId);
    setLessonId(row.lessonId);
    setTitles([row.name]);
    setMenuId(null);
  }

  async function deleteItem(row: TopicRow) {
    setMenuId(null);
    if (!confirm(`Delete ${row.name}?`)) return;
    setError("");
    try {
      await api(`/learning/topics/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the topic.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Class", "Section", "Subject", "Lesson", "Topic"],
        ...filtered.map((row, index) => [String(index + 1), row.className, row.sectionName, row.subjectName, row.lessonName, row.name]),
      ],
      format,
      "topics",
    );
  }

  const emptyText = loading ? "Processing..." : "No Data Available In Table";

  return (
    <section className="vb-page sec-page uc-page ls-page">
      <div className="aq-top">
        <h1>Add Topic</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Lesson Plan</span>
          <span>|</span>
          <strong>Topic</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="ls-side" onSubmit={(event) => void onSave(event)}>
          <div className="vb-form aq-card">
            <h2>Add Topic</h2>
            <SuggestField
              label="Class"
              required
              value={classId}
              options={classes}
              placeholder="Select Class *"
              empty="No classes found."
              searchPlaceholder="Search class..."
              onPick={pickClass}
            />
            <SuggestField
              label="Section"
              required
              value={sectionId}
              options={sectionOptions}
              placeholder="Select Section *"
              disabled={!classId}
              empty="No sections for this class."
              searchPlaceholder="Search section..."
              onPick={pickSection}
            />
            <SuggestField
              label="Subject"
              required
              value={subjectId}
              options={subjects}
              placeholder="Select Subject *"
              disabled={!classId}
              empty="No subjects for this class. Assign a subject first."
              searchPlaceholder="Search subject..."
              onPick={pickSubject}
            />
            <SuggestField
              label="Lesson"
              required
              value={lessonId}
              options={lessonOptions}
              placeholder="Select Lesson *"
              disabled={!classId || !subjectId}
              empty="No lessons for this class and subject yet. Add them in Lesson Plan → Lesson."
              searchPlaceholder="Search lesson..."
              onPick={setLessonId}
            />
          </div>

          <div className="vb-form aq-card">
            <div className="ls-name-head">
              <h2>Add Topic</h2>
              {editing ? null : (
                <button className="ls-plus" type="button" onClick={addTitle} aria-label="Add topic">
                  <i className="fa-solid fa-plus" />
                </button>
              )}
            </div>
            {titles.map((title, index) => (
              <label className="ls-title-row" key={index}>
                <span className="vb-label">Title</span>
                <div>
                  <input className={control} value={title} onChange={(event) => setTitle(index, event.target.value)} />
                  <button className="ls-trash" type="button" onClick={() => removeTitle(index)} aria-label="Remove topic">
                    <i className="fa-solid fa-trash" />
                  </button>
                </div>
              </label>
            ))}
          </div>

          <div className="aq-card ls-save-card">
            <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
              <i className="fa-solid fa-check" /> {busy ? "Saving…" : "Save Topic"}
            </button>
          </div>
        </form>

        <div className="vb-list aq-card sec-list sm-list">
          <div className="sm-list-head">
            <h2>Topic List</h2>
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
                    <button className="sec-sort" type="button" onClick={() => toggleSort("class")}>
                      <i className={`fa-solid fa-sort-${sortKey === "class" && sortDir === "asc" ? "up" : "down"}`} /> Class
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("section")}>
                      <i className={`fa-solid fa-sort-${sortKey === "section" && sortDir === "asc" ? "up" : "down"}`} /> Section
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("subject")}>
                      <i className={`fa-solid fa-sort-${sortKey === "subject" && sortDir === "asc" ? "up" : "down"}`} /> Subject
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("lesson")}>
                      <i className={`fa-solid fa-sort-${sortKey === "lesson" && sortDir === "asc" ? "up" : "down"}`} /> Lesson
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("topic")}>
                      <i className={`fa-solid fa-sort-${sortKey === "topic" && sortDir === "asc" ? "up" : "down"}`} /> Topic
                    </button>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Action
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={7}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row, index) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                      <td>{row.className}</td>
                      <td>{row.sectionName}</td>
                      <td>{row.subjectName}</td>
                      <td>{row.lessonName}</td>
                      <td>{row.name}</td>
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
            {visible.length === 0 ? <p className="sm-empty-msg">{emptyText}</p> : null}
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
              {filtered.length === 0 ? null : <strong>{Math.min(page, pages)}</strong>}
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
