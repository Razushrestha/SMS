"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { sectionsForClass, type ClassOption, type SectionOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Category = { id: string; name: string };
type Subcategory = { id: string; categoryId: string; name: string };
type Course = {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
  subcategoryId: string | null;
  subcategoryName: string | null;
  classId: string | null;
  className: string | null;
  sectionId: string | null;
  sectionName: string | null;
  price: string;
  published: boolean;
  chapterCount: number;
  lessonCount: number;
  instructorId: string | null;
  instructorName: string | null;
  createdByName: string;
  createdAt: string;
};

type SortKey = "sl" | "title" | "category" | "chapters" | "price" | "class" | "section" | "published" | "createdBy" | "created" | "instructor";

const PAGE_SIZE = 10;

function money(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export default function CourseListPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [rows, setRows] = useState<Course[]>([]);
  const [criteria, setCriteria] = useState({ categoryId: "", subcategoryId: "", classId: "", sectionId: "", status: "published" });
  const [applied, setApplied] = useState(criteria);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("created");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);

  const criteriaSections = criteria.classId ? sectionsForClass(classes, criteria.classId, sections) : [];
  const criteriaSubs = subcategories.filter((row) => row.categoryId === criteria.categoryId);

  async function load() {
    const [categoryRows, subRows, classRows, sectionRows, courseRows] = await Promise.all([
      api<Category[]>("/learning/course-categories"),
      api<Subcategory[]>("/learning/course-subcategories"),
      api<ClassOption[]>("/classes"),
      api<SectionOption[]>("/sections"),
      api<Course[]>("/learning/courses"),
    ]);
    setCategories(categoryRows);
    setSubcategories(subRows);
    setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
    setSections(sectionRows);
    setRows(courseRows);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = rows
      .filter((row) => {
        if (applied.categoryId && row.categoryId !== applied.categoryId) return false;
        if (applied.subcategoryId && row.subcategoryId !== applied.subcategoryId) return false;
        if (applied.classId && row.classId !== applied.classId) return false;
        if (applied.sectionId && row.sectionId !== applied.sectionId) return false;
        if (applied.status === "published" && !row.published) return false;
        if (applied.status === "unpublished" && row.published) return false;
        if (!needle) return true;
        return `${row.title} ${row.categoryName} ${row.className ?? ""} ${row.sectionName ?? ""} ${row.instructorName ?? ""} ${row.createdByName}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (sortKey === "title") return a.title.localeCompare(b.title) * dir;
        if (sortKey === "category") return a.categoryName.localeCompare(b.categoryName) * dir;
        if (sortKey === "chapters") return (a.chapterCount - b.chapterCount) * dir;
        if (sortKey === "price") return (Number(a.price) - Number(b.price)) * dir;
        if (sortKey === "class") return (a.className ?? "").localeCompare(b.className ?? "") * dir;
        if (sortKey === "section") return (a.sectionName ?? "").localeCompare(b.sectionName ?? "") * dir;
        if (sortKey === "published") return (Number(a.published) - Number(b.published)) * dir;
        if (sortKey === "createdBy") return a.createdByName.localeCompare(b.createdByName) * dir;
        if (sortKey === "instructor") return (a.instructorName ?? "").localeCompare(b.instructorName ?? "") * dir;
        if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
        return a.createdAt.localeCompare(b.createdAt) * dir;
      });
    return list;
  }, [rows, applied, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "created" ? "desc" : "asc");
    }
  }

  function pickCriteria<K extends keyof typeof criteria>(key: K, value: (typeof criteria)[K]) {
    setCriteria((current) => {
      const next = { ...current, [key]: value };
      if (key === "categoryId") next.subcategoryId = "";
      if (key === "classId") next.sectionId = "";
      return next;
    });
  }

  async function deleteItem(row: Course) {
    if (!confirm(`Delete ${row.title}?`)) return;
    setError("");
    try {
      await api(`/learning/courses/${row.id}`, { method: "DELETE" });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the course.");
    }
  }

  async function togglePublished(row: Course) {
    setError("");
    try {
      await api(`/learning/courses/${row.id}/published`, { method: "PATCH", body: JSON.stringify({ published: !row.published }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the course.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Title", "Category", "Chapters", "Price", "Class", "Section", "Published Status", "Created By", "Created Date", "Instructor"],
        ...filtered.map((row, index) => [
          String(index + 1),
          row.title,
          row.categoryName,
          `${row.chapterCount} / ${row.lessonCount}`,
          money(row.price),
          row.className || "All Classes",
          row.sectionName || "All Sections",
          row.published ? "Published" : "Unpublished",
          row.createdByName,
          materialPrettyDate(row.createdAt),
          row.instructorName || "",
        ]),
      ],
      format,
      "course-list",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page clist-page">
      <div className="aq-top print:hidden">
        <h1>Course List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Course</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <form
        className="aq-card gc-card os-card clist-criteria print:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          setApplied({ ...criteria });
          setPage(1);
        }}
      >
        <div className="clist-criteria-head">
          <h2>Select Criteria</h2>
          <Link className="clist-add" href="/admin/lms/courses/new">
            <i className="fa-solid fa-plus" /> Add
          </Link>
        </div>
        <div className="gc-grid">
          <label>
            <span className="vb-label">Select Category</span>
            <select className={control} value={criteria.categoryId} onChange={(event) => pickCriteria("categoryId", event.target.value)}>
              <option value="">Select Category</option>
              {categories.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select SubCategory</span>
            <select className={control} value={criteria.subcategoryId} onChange={(event) => pickCriteria("subcategoryId", event.target.value)}>
              <option value="">Select SubCategory</option>
              {criteriaSubs.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Class</span>
            <select className={control} value={criteria.classId} onChange={(event) => pickCriteria("classId", event.target.value)}>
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
            <select className={control} value={criteria.sectionId} onChange={(event) => pickCriteria("sectionId", event.target.value)}>
              <option value="">Select Section</option>
              {criteriaSections.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Status</span>
            <select className={control} value={criteria.status} onChange={(event) => pickCriteria("status", event.target.value)}>
              <option value="">All</option>
              <option value="published">Published</option>
              <option value="unpublished">Unpublished</option>
            </select>
          </label>
        </div>
        <button className="esk-btn-primary gc-search" type="submit">
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>

      <div className="vb-list aq-card sec-list sm-list clist-list">
        <div className="sm-list-head print:hidden">
          <h2>Course List</h2>
          <label className="aq-quick">
            <i className="fa-solid fa-magnifying-glass" />
            <input
              value={quick}
              onChange={(event) => {
                setQuick(event.target.value);
                setPage(1);
              }}
              placeholder="SEARCH"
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
                {(
                  [
                    ["sl", "SL"],
                    ["title", "Title"],
                    ["category", "Category"],
                    ["chapters", "Chapters/Chapters"],
                    ["price", "Price"],
                    ["class", "Class"],
                    ["section", "Section"],
                    ["published", "Published Status"],
                    ["createdBy", "Created By"],
                    ["created", "Created Date"],
                    ["instructor", "Instructor"],
                  ] as Array<[SortKey, string]>
                ).map(([key, label]) => (
                  <th key={key}>
                    <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
                      <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} /> {label}
                    </button>
                  </th>
                ))}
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
                  <td colSpan={12}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td>{row.title}</td>
                    <td>{row.categoryName}</td>
                    <td>
                      {row.chapterCount} / {row.lessonCount}
                    </td>
                    <td>{money(row.price)}</td>
                    <td>{row.className || "All Classes"}</td>
                    <td>{row.sectionName || "All Sections"}</td>
                    <td>
                      <button
                        className={`clist-switch${row.published ? " is-on" : ""}`}
                        type="button"
                        aria-pressed={row.published}
                        onClick={() => void togglePublished(row)}
                      />
                    </td>
                    <td>{row.createdByName}</td>
                    <td>{materialPrettyDate(row.createdAt)}</td>
                    <td>{row.instructorName || ""}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button type="button" onClick={() => router.push(`/admin/lms/courses/${row.id}/edit`)}>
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
          {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
        </div>
        <div className="aq-pager print:hidden">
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
    </section>
  );
}
