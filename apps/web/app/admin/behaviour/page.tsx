"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { sectionsForClass, type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import {
  academicYearOptions,
  BEHAVIOUR_PAGE_SIZE as PAGE_SIZE,
  classSection,
  incidentScore,
  tallyAssignments,
  type BehaviourAssignment as Assignment,
  type BehaviourStudent as Student,
} from "@/lib/behaviour";
import { materialCsv } from "@/lib/study-materials";

type SortKey = "rank" | "registrationNo" | "name" | "className" | "points" | "incidents";

export default function BehaviourRankReportPage() {
  const [rows, setRows] = useState<Student[]>([]);
  const years = useMemo(() => academicYearOptions(rows.map((row) => row.academicSession)), [rows]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [year, setYear] = useState(years[1] ?? "");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [type, setType] = useState("");
  const [applied, setApplied] = useState<{ year: string; classId: string; sectionId: string; type: string } | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [report, setReport] = useState<Student | null>(null);

  const sections = useMemo(() => sectionsForClass(classes, classId), [classes, classId]);
  const types = useMemo(() => {
    const names = [...new Set(rows.map((row) => row.categoryName).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b));
    return names;
  }, [rows]);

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

  const ranked = useMemo(() => {
    if (!applied) return [];
    const needle = quick.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (row.status === "inactive") return false;
      if (applied.year && row.academicSession && row.academicSession !== applied.year) return false;
      if (applied.classId && row.classId !== applied.classId) return false;
      if (applied.sectionId && row.sectionId && row.sectionId !== applied.sectionId) return false;
      if (applied.type === "positive") {
        if ((totals.get(row.id)?.points ?? 0) <= 0) return false;
      } else if (applied.type === "negative") {
        if ((totals.get(row.id)?.points ?? 0) >= 0) return false;
      } else if (applied.type && row.categoryName !== applied.type) return false;
      if (needle) {
        const tally = totals.get(row.id);
        const hay = `${row.registrationNo} ${row.name} ${classSection(row)} ${row.categoryName ?? ""} ${tally?.points ?? 0}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const ordered = list
      .map((row) => ({
        ...row,
        points: totals.get(row.id)?.points ?? 0,
        incidents: totals.get(row.id)?.incidents ?? 0,
      }))
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
    return ordered.map((row, index) => ({ ...row, rank: index + 1 }));
  }, [rows, applied, quick, totals]);

  const filtered = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return ranked.slice().sort((a, b) => {
      const left = sortKey === "className" ? classSection(a) : sortKey === "points" || sortKey === "incidents" || sortKey === "rank" ? a[sortKey] : a[sortKey];
      const right = sortKey === "className" ? classSection(b) : sortKey === "points" || sortKey === "incidents" || sortKey === "rank" ? b[sortKey] : b[sortKey];
      if (typeof left === "number" && typeof right === "number") return (left - right) * dir;
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * dir;
    });
  }, [ranked, sortKey, sortDir]);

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
    setError("");
    setApplied({ year, classId, sectionId, type });
    setPage(1);
    setSortKey("rank");
    setSortDir("asc");
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "rank" || key === "name" || key === "registrationNo" || key === "className" ? "asc" : "desc");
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
        ["Rank", "Admission No.", "Student Name", "Class", "Type", "Total Points", "Total Incidents"],
        ...filtered.map((row) => [String(row.rank), row.registrationNo, row.name, classSection(row), row.categoryName ?? "", String(row.points), String(row.incidents)]),
      ],
      format,
      "behaviour-rank-report",
    );
  }

  return (
    <section className="vb-page sec-page ms-page ai-page sir-page bbr-page">
      <div className="aq-top print:hidden">
        <h1>Student Behaviour Rank Report</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Behaviour Records</span>
          <span>|</span>
          <strong>Student Behaviour Rank Report</strong>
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
        <div className="ms-filters bbr-filters">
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
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} disabled={!classId}>
              <option value="">{classId ? "Select Section" : "Select Class first"}</option>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>Type</span>
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">Select Type</option>
              <option value="positive">Positive</option>
              <option value="negative">Negative</option>
              {types.map((item) => (
                <option key={item} value={item}>
                  {item}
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
            <h2>Student Behaviour Rank Report</h2>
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
                  <th>{sortHead("rank", "Rank")}</th>
                  <th>{sortHead("registrationNo", "Admission No.")}</th>
                  <th>{sortHead("name", "Student Name")}</th>
                  <th>{sortHead("className", "Class")}</th>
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
                    <td colSpan={7}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className={`bbr-rank${row.rank <= 3 ? " is-top" : ""}`}>{row.rank}</span>
                      </td>
                      <td>{row.registrationNo}</td>
                      <td>{row.name}</td>
                      <td>{classSection(row)}</td>
                      <td className={row.points < 0 ? "bbr-neg" : row.points > 0 ? "bbr-pos" : undefined}>{row.points}</td>
                      <td>{row.incidents}</td>
                      <td>
                        <button className="cl-select" type="button" onClick={() => setReport(row)}>
                          View
                        </button>
                      </td>
                    </tr>
                  ))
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
        <div className="aq-backdrop print:hidden" role="dialog" aria-modal="true" aria-labelledby="bbr-title" onClick={() => setReport(null)}>
          <div className="aq-modal inc-modal" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="bbr-title">Behaviour Rank</h2>
              <button type="button" aria-label="Close" onClick={() => setReport(null)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              <p className="ai-student">
                {report.name} <span>{classSection(report)}</span>
              </p>
              <p className="bbr-summary">
                Rank {ranked.find((row) => row.id === report.id)?.rank ?? "—"} · {reportTally?.points ?? 0} points · {reportTally?.incidents ?? 0} incidents
              </p>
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
    </section>
  );
}
