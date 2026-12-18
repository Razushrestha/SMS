"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { BEHAVIOUR_PAGE_SIZE as PAGE_SIZE, type BehaviourAssignment as Assignment, type BehaviourIncident as Incident } from "@/lib/behaviour";
import { materialCsv } from "@/lib/study-materials";

type SortKey = "name" | "students";

type IncidentRow = {
  id: string;
  name: string;
  students: number;
};

export default function IncidentWiseReportPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<Incident[]>("/behaviour/incidents"), api<Assignment[]>("/behaviour/assignments")])
      .then(([catalog, assigned]) => {
        setIncidents(catalog);
        setAssignments(assigned);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const rows = useMemo<IncidentRow[]>(() => {
    const counts = new Map<string, Set<string>>();
    for (const row of assignments) {
      const set = counts.get(row.incidentId) ?? new Set<string>();
      set.add(row.studentId);
      counts.set(row.incidentId, set);
    }
    return incidents.map((incident) => ({
      id: incident.id,
      name: incident.name,
      students: counts.get(incident.id)?.size ?? 0,
    }));
  }, [incidents, assignments]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle ? rows.filter((row) => `${row.name} ${row.students}`.toLowerCase().includes(needle)) : rows.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      if (sortKey === "students") return (a.students - b.students) * dir;
      return a.name.localeCompare(b.name, undefined, { numeric: true }) * dir;
    });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "students" ? "desc" : "asc");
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
      [["Incidents", "Students"], ...filtered.map((row) => [row.name, String(row.students)])],
      format,
      "incident-wise-report",
    );
  }

  return (
    <section className="vb-page sec-page uc-page inc-page bbr-page csr-page iwr-page">
      <div className="aq-top print:hidden">
        <h1>Incident Wise Report</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Behaviour Records</span>
          <span>|</span>
          <strong>Incident Wise Report</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <div className="vb-list aq-card sec-list sm-list inc-list">
        <div className="inc-toolbar print:hidden">
          <h2>Incident Wise Report</h2>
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
          <div className="inc-tools">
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
        </div>
        <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>

        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>{sortHead("name", "Incidents")}</th>
                <th>{sortHead("students", "Students")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={2}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.students}</td>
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
            {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
              <button className={n === page ? "is-on" : undefined} key={n} type="button" onClick={() => setPage(n)}>
                {n}
              </button>
            ))}
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
