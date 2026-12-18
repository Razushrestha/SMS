"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { BEHAVIOUR_PAGE_SIZE as PAGE_SIZE, incidentScore, type BehaviourAssignment as Assignment } from "@/lib/behaviour";
import { materialCsv } from "@/lib/study-materials";

type Student = {
  id: string;
  name: string;
  classId: string;
  sectionId: string | null;
  sectionName: string | null;
  status: string;
};

type SortKey = "rank" | "name" | "students" | "sections" | "points";

type ClassRank = {
  id: string;
  name: string;
  students: number;
  sectionsLabel: string;
  points: number;
  rank: number;
  sections: Array<{ id: string; name: string; students: number; points: number }>;
};

export default function ClassSectionReportPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [people, setPeople] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<ClassRank | null>(null);

  useEffect(() => {
    Promise.all([api<ClassOption[]>("/classes"), api<Student[]>("/students"), api<Assignment[]>("/behaviour/assignments")])
      .then(([rooms, students, assigned]) => {
        setClasses(rooms);
        setPeople(students);
        setAssignments(assigned);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const scores = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of assignments) {
      map.set(row.studentId, (map.get(row.studentId) ?? 0) + incidentScore(row));
    }
    return map;
  }, [assignments]);

  const ranked = useMemo(() => {
    const active = people.filter((row) => row.status !== "inactive");
    const list: Omit<ClassRank, "rank">[] = classes.map((room) => {
      const inClass = active.filter((row) => row.classId === room.id);
      const catalog = room.sections?.length
        ? room.sections
        : [...new Map(inClass.filter((row) => row.sectionId).map((row) => [row.sectionId, { id: row.sectionId as string, name: row.sectionName || "—" }])).values()];
      const sections = catalog.map((section) => {
        const members = inClass.filter((row) => row.sectionId === section.id);
        return {
          id: section.id,
          name: section.name,
          students: members.length,
          points: members.reduce((sum, row) => sum + (scores.get(row.id) ?? 0), 0),
        };
      });
      const unassigned = inClass.filter((row) => !row.sectionId);
      if (unassigned.length) {
        sections.push({
          id: `${room.id}-none`,
          name: "",
          students: unassigned.length,
          points: unassigned.reduce((sum, row) => sum + (scores.get(row.id) ?? 0), 0),
        });
      }
      return {
        id: room.id,
        name: room.name,
        students: inClass.length,
        sectionsLabel: sections.map((section) => `${section.name}-(${section.students})`).join(", "),
        points: inClass.reduce((sum, row) => sum + (scores.get(row.id) ?? 0), 0),
        sections,
      };
    });
    return list
      .sort((a, b) => b.points - a.points || b.students - a.students || a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map((row, index) => ({ ...row, rank: index + 1 }));
  }, [classes, people, scores]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? ranked.filter((row) => `${row.rank} ${row.name} ${row.students} ${row.sectionsLabel} ${row.points}`.toLowerCase().includes(needle))
      : ranked.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const left = sortKey === "name" || sortKey === "sections" ? (sortKey === "sections" ? a.sectionsLabel : a.name) : a[sortKey];
      const right = sortKey === "name" || sortKey === "sections" ? (sortKey === "sections" ? b.sectionsLabel : b.name) : b[sortKey];
      if (typeof left === "number" && typeof right === "number") return (left - right) * dir;
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * dir;
    });
  }, [ranked, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "points" || key === "students" ? "desc" : "asc");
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
        ["Rank", "Class", "Students", "Section-(Students)", "Total Points"],
        ...filtered.map((row) => [String(row.rank), row.name, String(row.students), row.sectionsLabel, String(row.points)]),
      ],
      format,
      "class-section-rank-report",
    );
  }

  return (
    <section className="vb-page sec-page uc-page inc-page bbr-page csr-page">
      <div className="aq-top print:hidden">
        <h1>Class Section Wise Rank Report</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Behaviour Records</span>
          <span>|</span>
          <strong>Class Section Wise Rank Report</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <div className="vb-list aq-card sec-list sm-list inc-list">
        <div className="inc-toolbar print:hidden">
          <h2>Class Section Wise Rank Report</h2>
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
                <th>{sortHead("rank", "Rank")}</th>
                <th>{sortHead("name", "Class")}</th>
                <th>{sortHead("students", "Students")}</th>
                <th>{sortHead("sections", "Section-(Students)")}</th>
                <th>{sortHead("points", "Total Points")}</th>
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
                  <td colSpan={6}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td className="csr-rank">{row.rank}</td>
                    <td>{row.name}</td>
                    <td>{row.students}</td>
                    <td>{row.sectionsLabel || "—"}</td>
                    <td className={row.points < 0 ? "bbr-neg" : row.points > 0 ? "bbr-pos" : undefined}>{row.points}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button
                              type="button"
                              onClick={() => {
                                setDetail(row);
                                setMenuId(null);
                              }}
                            >
                              View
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
            {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
              <button
                className={n === page ? "is-on" : undefined}
                key={n}
                type="button"
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            ))}
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </div>

      {detail ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="csr-title" onClick={() => setDetail(null)}>
          <div className="aq-modal inc-modal" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="csr-title">{detail.name}</h2>
              <button type="button" aria-label="Close" onClick={() => setDetail(null)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              <p className="bbr-summary">
                Rank {detail.rank} · {detail.students} students · {detail.points} points
              </p>
              <div className="esk-table-scroll">
                <table className="esk-table aq-table vb-table">
                  <thead>
                    <tr>
                      <th>Section</th>
                      <th>Students</th>
                      <th>Total Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.sections.length === 0 ? (
                      <tr>
                        <td colSpan={3}>No sections.</td>
                      </tr>
                    ) : (
                      detail.sections.map((section) => (
                        <tr key={section.id}>
                          <td>{section.name || "Unassigned"}</td>
                          <td>{section.students}</td>
                          <td>{section.points}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={() => setDetail(null)}>
                CLOSE
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </section>
  );
}
