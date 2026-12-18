"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { sectionsForClass, type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  academicYearOptions,
  BEHAVIOUR_PAGE_SIZE as PAGE_SIZE,
  classSection,
  genderLabel,
  incidentScore,
  tallyAssignments,
  type BehaviourAssignment as Assignment,
  type BehaviourStudent as Student,
} from "@/lib/behaviour";
import { materialCsv } from "@/lib/study-materials";

type SortKey = "registrationNo" | "name" | "className" | "gender" | "smsPhone" | "points" | "incidents";

export default function StudentIncidentReportPage() {
  const [rows, setRows] = useState<Student[]>([]);
  const years = useMemo(() => academicYearOptions(rows.map((row) => row.academicSession)), [rows]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [year, setYear] = useState(years[1] ?? "");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [applied, setApplied] = useState<{ year: string; classId: string; sectionId: string } | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("registrationNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Student | null>(null);

  const sections = useMemo(() => sectionsForClass(classes, classId), [classes, classId]);

  useEffect(() => {
    Promise.all([api<Student[]>("/students"), api<ClassOption[]>("/classes"), api<Assignment[]>("/behaviour/assignments")])
      .then(([people, rooms, assigned]) => {
        setRows(people);
        setClasses(rooms);
        setAssignments(assigned);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const totals = useMemo(() => tallyAssignments(assignments), [assignments]);

  const filtered = useMemo(() => {
    if (!applied) return [];
    const needle = quick.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (row.status === "inactive") return false;
      if (applied.year && row.academicSession && row.academicSession !== applied.year) return false;
      if (row.classId !== applied.classId) return false;
      if (applied.sectionId && row.sectionId && row.sectionId !== applied.sectionId) return false;
      if (needle) {
        const tally = totals.get(row.id);
        const hay = `${row.registrationNo} ${row.name} ${classSection(row)} ${genderLabel(row.gender)} ${row.smsPhone ?? ""} ${tally?.points ?? 0}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const tallyA = totals.get(a.id);
      const tallyB = totals.get(b.id);
      const left =
        sortKey === "className"
          ? classSection(a)
          : sortKey === "gender"
            ? genderLabel(a.gender)
            : sortKey === "smsPhone"
              ? a.smsPhone ?? ""
              : sortKey === "points"
                ? String(tallyA?.points ?? 0).padStart(6, "0")
                : sortKey === "incidents"
                  ? String(tallyA?.incidents ?? 0).padStart(6, "0")
                  : a[sortKey];
      const right =
        sortKey === "className"
          ? classSection(b)
          : sortKey === "gender"
            ? genderLabel(b.gender)
            : sortKey === "smsPhone"
              ? b.smsPhone ?? ""
              : sortKey === "points"
                ? String(tallyB?.points ?? 0).padStart(6, "0")
                : sortKey === "incidents"
                  ? String(tallyB?.incidents ?? 0).padStart(6, "0")
                  : b[sortKey];
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * dir;
    });
  }, [rows, applied, quick, sortKey, sortDir, totals]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const reportRows = report ? assignments.filter((row) => row.studentId === report.id) : [];
  const reportTally = report ? totals.get(report.id) : undefined;

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!year) {
      setError("Academic year is required.");
      return;
    }
    if (!classId) {
      setError("Class is required.");
      return;
    }
    if (sections.length && !sectionId) {
      setError("Section is required.");
      return;
    }
    setError("");
    setApplied({ year, classId, sectionId });
    setPage(1);
    setMenuId(null);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: SortKey, label: string) {
    const icon = sortKey !== key ? "fa-sort" : sortDir === "asc" ? "fa-sort-up" : "fa-sort-down";
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid ${icon}`} />
      </button>
    );
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["Admission No.", "Student Name", "Class", "Gender", "Phone", "Total Points", "Total Incidents"],
        ...filtered.map((row) => {
          const tally = totals.get(row.id);
          return [
            row.registrationNo,
            row.name,
            classSection(row),
            genderLabel(row.gender),
            row.smsPhone ?? "",
            String(tally?.points ?? 0),
            String(tally?.incidents ?? 0),
          ];
        }),
      ],
      format,
      "student-incident-report",
    );
  }

  return (
    <section className="vb-page sec-page ms-page ai-page sir-page">
      <div className="aq-top print:hidden">
        <h1>Student Incident Report</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Behaviour Records</span>
          <span>|</span>
          <strong>Student Incident Report</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <form className="sa-card ms-criteria print:hidden" onSubmit={onSearch}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="ms-filters sir-filters">
          <label className="sa-field">
            <span>
              Academic Year <i>*</i>
            </span>
            <select value={year} onChange={(event) => setYear(event.target.value)} required>
              {years.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Class <i>*</i>
            </span>
            <select
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId("");
              }}
              required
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
            <span>
              Section <i>*</i>
            </span>
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} disabled={!classId} required>
              <option value="">{classId ? "Select Section *" : "Select Class first"}</option>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit">
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </form>

      {applied ? (
        <div className="vb-list aq-card sec-list sm-list ms-list ai-list print:hidden">
          <div className="sm-list-head">
            <h2>Student Incident Report</h2>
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
                  <th>{sortHead("registrationNo", "Admission No.")}</th>
                  <th>{sortHead("name", "Student Name")}</th>
                  <th>{sortHead("className", "Class")}</th>
                  <th>{sortHead("gender", "Gender")}</th>
                  <th>{sortHead("smsPhone", "Phone")}</th>
                  <th>{sortHead("points", "Total Points")}</th>
                  <th>{sortHead("incidents", "Total Incidents")}</th>
                  <th>
                    <span className="sec-sort">
                      Actions <i className="fa-solid fa-sort" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={8}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row) => {
                    const tally = totals.get(row.id);
                    return (
                      <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                        <td>{row.registrationNo}</td>
                        <td>{row.name}</td>
                        <td>{classSection(row)}</td>
                        <td>{genderLabel(row.gender)}</td>
                        <td>{row.smsPhone || ""}</td>
                        <td>{tally?.points ?? 0}</td>
                        <td>{tally?.incidents ?? 0}</td>
                        <td>
                          <div className="sec-pick">
                            <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                              Select <i className="fa-solid fa-chevron-down" />
                            </button>
                            {menuId === row.id ? (
                              <div className="sec-menu">
                                <button type="button" onClick={() => { setReport(row); setMenuId(null); }}>
                                  View Report
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReport(row);
                                    setMenuId(null);
                                    window.setTimeout(() => window.print(), 50);
                                  }}
                                >
                                  Print
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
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
      ) : null}

      {report ? (
        <div
          className="aq-backdrop print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sir-report-title"
          onClick={() => setReport(null)}
        >
          <div className="aq-modal inc-modal sir-modal" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="sir-report-title">Student Incident Report</h2>
              <button type="button" aria-label="Close" onClick={() => setReport(null)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              <div className="sir-meta">
                <p className="ai-student">
                  {report.name} <span>{classSection(report)}</span>
                </p>
                <ul>
                  <li>
                    <span>Admission No.</span> {report.registrationNo}
                  </li>
                  <li>
                    <span>Gender</span> {genderLabel(report.gender) || "—"}
                  </li>
                  <li>
                    <span>Phone</span> {report.smsPhone || "—"}
                  </li>
                  <li>
                    <span>Total Points</span> {reportTally?.points ?? 0}
                  </li>
                </ul>
              </div>
              <div className="esk-table-scroll">
                <table className="esk-table aq-table vb-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Incident</th>
                      <th>Points</th>
                      <th>Description</th>
                      <th>Student Comment</th>
                      <th>Parent Comment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportRows.length === 0 ? (
                      <tr>
                        <td colSpan={6}>No incidents assigned.</td>
                      </tr>
                    ) : (
                      reportRows.map((row) => (
                        <tr key={row.id}>
                          <td>{row.assignedOn}</td>
                          <td>{row.incidentName}</td>
                          <td>{incidentScore(row)}</td>
                          <td>{row.note || "NONE"}</td>
                          <td>{row.studentComment || "—"}</td>
                          <td>{row.parentComment || "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={() => setReport(null)}>
                CLOSE
              </button>
              <button className="esk-btn-primary" type="button" onClick={() => window.print()}>
                PRINT
              </button>
            </footer>
          </div>
        </div>
      ) : null}

      {report ? (
        <article className="sir-print">
          <h1>Student Incident Report</h1>
          <p>
            {report.name} · {classSection(report)} · Admission {report.registrationNo}
          </p>
          <p>
            Gender {genderLabel(report.gender) || "—"} · Phone {report.smsPhone || "—"} · Total points {reportTally?.points ?? 0}
          </p>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Incident</th>
                <th>Points</th>
                <th>Description</th>
                <th>Student Comment</th>
                <th>Parent Comment</th>
              </tr>
            </thead>
            <tbody>
              {reportRows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No incidents assigned.</td>
                </tr>
              ) : (
                reportRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.assignedOn}</td>
                    <td>{row.incidentName}</td>
                    <td>{incidentScore(row)}</td>
                    <td>{row.note || "NONE"}</td>
                    <td>{row.studentComment || "—"}</td>
                    <td>{row.parentComment || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </article>
      ) : null}
    </section>
  );
}
