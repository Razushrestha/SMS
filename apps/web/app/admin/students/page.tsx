"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type SectionOpt = { id: string; name: string };
type ClassRow = { id: string; name: string; sections?: SectionOpt[] };
type Student = {
  id: string;
  registrationNo: string;
  name: string;
  fatherName: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  rollNo: string | null;
  academicSession: string | null;
  categoryName: string | null;
  classId: string;
  sectionId: string | null;
  className: string;
  sectionName: string | null;
  smsPhone: string | null;
  status: string;
};

type SortKey = "registrationNo" | "name" | "fatherName" | "dateOfBirth" | "className" | "gender" | "categoryName" | "smsPhone";

const PAGE_SIZE = 10;

function academicYears() {
  const year = new Date().getFullYear();
  return [year - 1, year, year + 1].map((item) => `${item}(Jan-Dec)`);
}

function genderLabel(value: string | null) {
  if (value === "male") return "Male";
  if (value === "female") return "Female";
  if (value === "other") return "Others";
  return "";
}

function classSection(row: Student) {
  return `${row.className || ""}(${row.sectionName || ""})`;
}

export default function StudentsPage() {
  const years = useMemo(academicYears, []);
  const [rows, setRows] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [year, setYear] = useState(years[1] ?? "");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [rollQuery, setRollQuery] = useState("");
  const [applied, setApplied] = useState({ year: "", classId: "", sectionId: "", nameQuery: "", rollQuery: "" });
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("registrationNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const sections = useMemo(() => classes.find((item) => item.id === classId)?.sections ?? [], [classes, classId]);

  async function load() {
    const [people, rooms] = await Promise.all([api<Student[]>("/students"), api<ClassRow[]>("/classes")]);
    setRows(people);
    setClasses(rooms);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const name = applied.nameQuery.trim().toLowerCase();
    const roll = applied.rollQuery.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (row.status === "inactive") return false;
      if (applied.year && row.academicSession && row.academicSession !== applied.year) return false;
      if (applied.classId && row.classId !== applied.classId) return false;
      if (applied.sectionId && row.sectionId !== applied.sectionId) return false;
      if (name && !row.name.toLowerCase().includes(name)) return false;
      if (roll && !(row.rollNo ?? "").toLowerCase().includes(roll)) return false;
      if (needle) {
        const hay = `${row.registrationNo} ${row.name} ${row.fatherName ?? ""} ${classSection(row)} ${genderLabel(row.gender)} ${row.categoryName ?? ""} ${row.smsPhone ?? ""} ${row.rollNo ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const left =
        sortKey === "className"
          ? classSection(a)
          : sortKey === "gender"
            ? genderLabel(a.gender)
            : sortKey === "categoryName"
              ? a.categoryName ?? ""
              : sortKey === "smsPhone"
                ? a.smsPhone ?? ""
                : sortKey === "fatherName"
                  ? a.fatherName ?? ""
                  : sortKey === "dateOfBirth"
                    ? a.dateOfBirth ?? ""
                    : a[sortKey];
      const right =
        sortKey === "className"
          ? classSection(b)
          : sortKey === "gender"
            ? genderLabel(b.gender)
            : sortKey === "categoryName"
              ? b.categoryName ?? ""
              : sortKey === "smsPhone"
                ? b.smsPhone ?? ""
                : sortKey === "fatherName"
                  ? b.fatherName ?? ""
                  : sortKey === "dateOfBirth"
                    ? b.dateOfBirth ?? ""
                    : b[sortKey];
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * dir;
    });
  }, [rows, applied, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function search() {
    setApplied({ year, classId, sectionId, nameQuery, rollQuery });
    setPage(1);
    setMenuId(null);
  }

  async function remove(row: Student) {
    if (!confirm(`Delete ${row.name}? This cannot be undone.`)) return;
    setError("");
    try {
      await api(`/students/${row.id}`, { method: "DELETE" });
      setMenuId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the student.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["Admission No", "Name", "Father Name", "Date Of Birth", "Class(Section)", "Gender", "Type", "Phone"],
        ...filtered.map((row) => [
          row.registrationNo,
          row.name,
          row.fatherName ?? "",
          row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : "",
          classSection(row),
          genderLabel(row.gender),
          row.categoryName ?? "",
          row.smsPhone ?? "",
        ]),
      ],
      format,
      "student-list",
    );
  }

  function sortHead(key: SortKey, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} /> {label}
      </button>
    );
  }

  return (
    <section className="ms-page">
      <div className="aq-top print:hidden">
        <h1>Manage Student</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Student List</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}

      <article className="sa-card ms-criteria print:hidden">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <div className="sa-actions">
            <Link className="sa-import" href="/admin/students/new">
              <i className="fa-solid fa-plus" /> Add Student
            </Link>
            <Link className="os-fab" href="/admin" title="Dashboard">
              <i className="fa-solid fa-house" />
            </Link>
          </div>
        </div>
        <div className="ms-filters">
          <label className="sa-field">
            <span>Academic Year *</span>
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Class</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
              }}
            >
              <option value="">Select Class</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Section</span>
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
              <option value="">Select Section</option>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Search By Name</span>
            <input value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="Name" />
          </label>
          <label className="sa-field">
            <span>Search By Roll</span>
            <input value={rollQuery} onChange={(event) => setRollQuery(event.target.value)} placeholder="Roll" />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="button" onClick={search}>
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </article>

      <article className="sa-card ms-list sec-list">
        <div className="sm-list-head print:hidden">
          <h2>Student List</h2>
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
                <th>{sortHead("registrationNo", "Admission No")}</th>
                <th>{sortHead("name", "Name")}</th>
                <th>{sortHead("fatherName", "Father Name")}</th>
                <th>{sortHead("dateOfBirth", "Date Of Birth")}</th>
                <th>{sortHead("className", "Class(Section)")}</th>
                <th>{sortHead("gender", "Gender")}</th>
                <th>{sortHead("categoryName", "Type")}</th>
                <th>{sortHead("smsPhone", "Phone")}</th>
                <th>
                  <span className="sec-sort">
                    <i className="fa-solid fa-sort-down" /> Actions
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.registrationNo}</td>
                    <td>{row.name}</td>
                    <td>{row.fatherName}</td>
                    <td>{row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : ""}</td>
                    <td>{classSection(row)}</td>
                    <td>{genderLabel(row.gender)}</td>
                    <td>{row.categoryName}</td>
                    <td>{row.smsPhone}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <Link href={`/admin/students/${row.id}`}>Edit</Link>
                            <Link href={`/admin/students/${row.id}/login`}>Login</Link>
                            <Link href={`/admin/students/${row.id}/letter`}>Admission letter</Link>
                            <button type="button" onClick={() => void remove(row)}>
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
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} entries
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
      </article>
    </section>
  );
}
