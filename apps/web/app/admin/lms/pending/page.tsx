"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Category = { id: string; name: string };
type Staff = { id: string; name: string; status?: string };
type Course = {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
  classId: string | null;
  className: string | null;
  price: string;
  published: boolean;
  chapterCount: number;
  lessonCount: number;
  instructorId: string | null;
  instructorName: string | null;
  createdByName: string;
  createdAt: string;
};

type SortKey = "sl" | "title" | "category" | "chapters" | "price" | "class" | "instructor" | "status" | "created";

const PAGE_SIZE = 10;

function money(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export default function PendingCoursePage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [rows, setRows] = useState<Course[]>([]);
  const [criteria, setCriteria] = useState({ instructorId: "", categoryId: "", classId: "" });
  const [applied, setApplied] = useState(criteria);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("created");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);

  async function load() {
    const [categoryRows, classRows, employeeRows, courseRows] = await Promise.all([
      api<Category[]>("/learning/course-categories"),
      api<ClassOption[]>("/classes"),
      api<Staff[]>("/employees"),
      api<Course[]>("/learning/courses"),
    ]);
    setCategories(categoryRows);
    setClasses(classRows.map((row) => ({ ...row, sections: row.sections ?? [] })));
    setStaff(employeeRows.filter((row) => row.status !== "inactive"));
    setRows(courseRows.filter((row) => !row.published));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (applied.instructorId && row.instructorId !== applied.instructorId) return false;
        if (applied.categoryId && row.categoryId !== applied.categoryId) return false;
        if (applied.classId && row.classId !== applied.classId) return false;
        if (!needle) return true;
        return `${row.title} ${row.categoryName} ${row.className ?? ""} ${row.instructorName ?? ""} ${row.createdByName}`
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
        if (sortKey === "instructor") return (a.instructorName ?? "").localeCompare(b.instructorName ?? "") * dir;
        if (sortKey === "status") return a.id.localeCompare(b.id) * dir;
        if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
        return a.createdAt.localeCompare(b.createdAt) * dir;
      });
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

  async function approve(row: Course) {
    setError("");
    try {
      await api(`/learning/courses/${row.id}/published`, { method: "PATCH", body: JSON.stringify({ published: true }) });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve the course.");
    }
  }

  async function deleteItem(row: Course) {
    if (!confirm(`Reject and delete ${row.title}?`)) return;
    setError("");
    try {
      await api(`/learning/courses/${row.id}`, { method: "DELETE" });
      await load();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the course.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["SL", "Title", "Category", "Chapters", "Price", "Class", "Instructor", "Status", "Created Date"],
        ...filtered.map((row, index) => [
          String(index + 1),
          row.title,
          row.categoryName,
          `${row.chapterCount} / ${row.lessonCount}`,
          money(row.price),
          row.className || "All Classes",
          row.instructorName || "",
          "Pending",
          materialPrettyDate(row.createdAt),
        ]),
      ],
      format,
      "pending-courses",
    );
  }

  return (
    <section className="vb-page sec-page uc-page ls-page clist-page pc-page">
      <div className="aq-top print:hidden">
        <h1>Pending Course</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>LMS</span>
          <span>|</span>
          <strong>Pending Course</strong>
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
        <h2>Select Criteria</h2>
        <div className="gc-grid">
          <label>
            <span className="vb-label">Select Instructor</span>
            <select className={control} value={criteria.instructorId} onChange={(event) => setCriteria((current) => ({ ...current, instructorId: event.target.value }))}>
              <option value="">Select Instructor</option>
              {staff.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Category</span>
            <select className={control} value={criteria.categoryId} onChange={(event) => setCriteria((current) => ({ ...current, categoryId: event.target.value }))}>
              <option value="">Select Category</option>
              {categories.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Select Class</span>
            <select className={control} value={criteria.classId} onChange={(event) => setCriteria((current) => ({ ...current, classId: event.target.value }))}>
              <option value="">Select Class</option>
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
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
          <h2>Pending Course</h2>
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
                    ["instructor", "Instructor"],
                    ["status", "Status"],
                    ["created", "Created Date"],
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
                  <td colSpan={10}>&nbsp;</td>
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
                    <td>{row.instructorName || ""}</td>
                    <td>
                      <span className="pc-badge">Pending</span>
                    </td>
                    <td>{materialPrettyDate(row.createdAt)}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button type="button" onClick={() => void approve(row)}>
                              Approve
                            </button>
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
