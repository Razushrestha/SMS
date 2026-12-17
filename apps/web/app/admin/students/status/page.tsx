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
  categoryName: string | null;
  classId: string;
  sectionId: string | null;
  className: string;
  sectionName: string | null;
  smsPhone: string | null;
  status: string;
};

type SortKey = "registrationNo" | "rollNo" | "name" | "className" | "fatherName" | "dateOfBirth" | "gender" | "categoryName" | "smsPhone";

const PAGE_SIZE = 10;

function genderLabel(value: string | null) {
  if (value === "male") return "Male";
  if (value === "female") return "Female";
  if (value === "other") return "Others";
  return "";
}

function classSection(row: Student) {
  return `${row.className || ""}(${row.sectionName || ""})`;
}

export default function DisabledStudentsPage() {
  const [rows, setRows] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [admissionQuery, setAdmissionQuery] = useState("");
  const [applied, setApplied] = useState<{ classId: string; sectionId: string; nameQuery: string; admissionQuery: string } | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("registrationNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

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
    if (!applied) return [];
    const needle = quick.trim().toLowerCase();
    const name = applied.nameQuery.trim().toLowerCase();
    const admission = applied.admissionQuery.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (row.status !== "inactive") return false;
      if (applied.classId && row.classId !== applied.classId) return false;
      if (applied.sectionId && row.sectionId && row.sectionId !== applied.sectionId) return false;
      if (name && !row.name.toLowerCase().includes(name)) return false;
      if (admission && !row.registrationNo.toLowerCase().includes(admission)) return false;
      if (needle) {
        const hay = `${row.registrationNo} ${row.rollNo ?? ""} ${row.name} ${classSection(row)} ${row.fatherName ?? ""} ${genderLabel(row.gender)} ${row.categoryName ?? ""} ${row.smsPhone ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const value = (row: Student) => {
        if (sortKey === "className") return classSection(row);
        if (sortKey === "rollNo") return row.rollNo ?? "";
        if (sortKey === "gender") return genderLabel(row.gender);
        if (sortKey === "categoryName") return row.categoryName ?? "";
        if (sortKey === "smsPhone") return row.smsPhone ?? "";
        if (sortKey === "fatherName") return row.fatherName ?? "";
        if (sortKey === "dateOfBirth") return row.dateOfBirth ?? "";
        return row[sortKey];
      };
      return String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true }) * dir;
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
    setError("");
    setNote("");
    if (!classId) {
      setError("Class is required.");
      return;
    }
    setApplied({ classId, sectionId, nameQuery, admissionQuery });
    setPage(1);
    setMenuId(null);
  }

  async function enable(row: Student) {
    setError("");
    setNote("");
    try {
      await api(`/students/${row.id}`, { method: "PATCH", body: JSON.stringify({ status: "active" }) });
      setNote(`${row.name} is enabled.`);
      setMenuId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enable the student.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["Admission No", "Roll No", "Name", "Class", "Father Name", "Date Of Birth", "Gender", "Type", "Phone"],
        ...filtered.map((row) => [
          row.registrationNo,
          row.rollNo ?? "",
          row.name,
          classSection(row),
          row.fatherName ?? "",
          row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : "",
          genderLabel(row.gender),
          row.categoryName ?? "",
          row.smsPhone ?? "",
        ]),
      ],
      format,
      "disabled-students",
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
    <section className="ms-page dis-page">
      <div className="aq-top print:hidden">
        <h1>Disabled Students</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Disabled Students</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <article className="sa-card ms-criteria print:hidden">
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="dis-filters">
          <label className="sa-field">
            <span>Class *</span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
              }}
            >
              <option value="">Select Class *</option>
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
            <input value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} />
          </label>
          <label className="sa-field">
            <span>Search By Admission No</span>
            <input value={admissionQuery} onChange={(event) => setAdmissionQuery(event.target.value)} />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="button" onClick={search}>
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </article>

      <article className="sa-card ms-list sec-list sm-list">
        <div className="sm-list-head print:hidden">
          <h2>Disabled Students</h2>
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
                <th>{sortHead("rollNo", "Roll No")}</th>
                <th>{sortHead("name", "Name")}</th>
                <th>{sortHead("className", "Class")}</th>
                <th>{sortHead("fatherName", "Father Name")}</th>
                <th>{sortHead("dateOfBirth", "Date Of Birth")}</th>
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
                  <td colSpan={10}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.registrationNo}</td>
                    <td>{row.rollNo || "0"}</td>
                    <td>{row.name}</td>
                    <td>{classSection(row)}</td>
                    <td>{row.fatherName}</td>
                    <td>{row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : ""}</td>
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
                            <button type="button" onClick={() => void enable(row)}>
                              Enable
                            </button>
                            <Link href={`/admin/students/${row.id}`}>View</Link>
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
