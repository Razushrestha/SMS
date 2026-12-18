"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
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
  type BehaviourIncident as Incident,
  type BehaviourStudent as Student,
} from "@/lib/behaviour";
import { today } from "@/lib/dates";
import { materialCsv } from "@/lib/study-materials";

type SortKey = "registrationNo" | "name" | "className" | "gender" | "smsPhone" | "points" | "incidents";

export default function AssignIncidentPage() {
  const [rows, setRows] = useState<Student[]>([]);
  const years = useMemo(() => academicYearOptions(rows.map((row) => row.academicSession)), [rows]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [year, setYear] = useState(years[1] ?? "");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [rollQuery, setRollQuery] = useState("");
  const [applied, setApplied] = useState({ year: years[1] ?? "", classId: "", sectionId: "", nameQuery: "", rollQuery: "" });
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("registrationNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<Student | null>(null);
  const [history, setHistory] = useState<Student | null>(null);
  const [incidentId, setIncidentId] = useState("");
  const [assignedOn, setAssignedOn] = useState(today());
  const [note, setNote] = useState("");

  const sections = useMemo(() => sectionsForClass(classes, classId), [classes, classId]);

  async function load() {
    const [people, rooms, types, assigned] = await Promise.all([
      api<Student[]>("/students"),
      api<ClassOption[]>("/classes"),
      api<Incident[]>("/behaviour/incidents"),
      api<Assignment[]>("/behaviour/assignments"),
    ]);
    setRows(people);
    setClasses(rooms);
    setIncidents(types);
    setAssignments(assigned);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const totals = useMemo(() => tallyAssignments(assignments), [assignments]);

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
        const tally = totals.get(row.id);
        const hay = `${row.registrationNo} ${row.name} ${classSection(row)} ${genderLabel(row.gender)} ${row.smsPhone ?? ""} ${row.rollNo ?? ""} ${tally?.points ?? 0} ${tally?.incidents ?? 0}`.toLowerCase();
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
  const historyRows = history ? assignments.filter((row) => row.studentId === history.id) : [];
  const pickedIncident = incidents.find((row) => row.id === incidentId);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function search() {
    setApplied({ year, classId, sectionId, nameQuery, rollQuery });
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

  function sortIcon(key: SortKey) {
    if (sortKey !== key) return "fa-sort";
    return sortDir === "asc" ? "fa-sort-up" : "fa-sort-down";
  }

  function sortHead(key: SortKey, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid ${sortIcon(key)}`} />
      </button>
    );
  }

  function openAssign(row: Student) {
    setTarget(row);
    setIncidentId("");
    setAssignedOn(today());
    setNote("");
    setFormError("");
    setMenuId(null);
  }

  function closeAssign() {
    setTarget(null);
    setFormError("");
  }

  async function onAssign(event: FormEvent) {
    event.preventDefault();
    if (!target) return;
    if (!incidentId) {
      setFormError("Incident is required.");
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      setAssignments(
        await api<Assignment[]>("/behaviour/assignments", {
          method: "POST",
          body: JSON.stringify({ incidentId, studentId: target.id, assignedOn, note, classId: target.classId, sectionId: target.sectionId }),
        }),
      );
      closeAssign();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not assign the incident.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAssignment(row: Assignment) {
    if (!confirm(`Remove ${row.incidentName}?`)) return;
    try {
      await api(`/behaviour/assignments/${row.id}`, { method: "DELETE" });
      setAssignments((current) => current.filter((item) => item.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the incident.");
    }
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
      "assign-incidents",
    );
  }

  return (
    <section className="vb-page sec-page ms-page ai-page">
      <div className="aq-top print:hidden">
        <h1>Assign Incident</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Behaviour Records</span>
          <span>|</span>
          <strong>Assign Incident</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}

      <form
        className="sa-card ms-criteria print:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="ms-filters">
          <label className="sa-field">
            <span>
              Academic Year <i>*</i>
            </span>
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
            <span>Search By Name</span>
            <input value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="Name" />
          </label>
          <label className="sa-field">
            <span>Search By Roll</span>
            <input value={rollQuery} onChange={(event) => setRollQuery(event.target.value)} placeholder="Roll" />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit">
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
        </div>
      </form>

      <div className="vb-list aq-card sec-list sm-list ms-list ai-list">
        <div className="sm-list-head print:hidden">
          <h2>Assign Incident List</h2>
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
                              <button type="button" onClick={() => openAssign(row)}>
                                Assign Incident
                              </button>
                              <button type="button" onClick={() => { setHistory(row); setMenuId(null); }}>
                                View Incidents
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

      {target ? (
        <div
          className="aq-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-assign-title"
          onClick={() => {
            if (!busy) closeAssign();
          }}
        >
          <form className="aq-modal inc-modal" onSubmit={(event) => void onAssign(event)} onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="ai-assign-title">Assign Incident</h2>
              <button type="button" aria-label="Close" onClick={closeAssign}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              {formError ? <p className="esk-login-error">{formError}</p> : null}
              <p className="ai-student">
                {target.name} <span>{classSection(target)}</span>
              </p>
              <label>
                <span>
                  Incident <i>*</i>
                </span>
                <select className={control} value={incidentId} onChange={(event) => setIncidentId(event.target.value)}>
                  <option value="">Select Incident</option>
                  {incidents.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name} ({row.negative ? "−" : ""}
                      {row.points})
                    </option>
                  ))}
                </select>
              </label>
              {pickedIncident?.description ? <p className="brm-desc">{pickedIncident.description}</p> : null}
              <label>
                <span>
                  Date <i>*</i>
                </span>
                <input className={control} type="date" value={assignedOn} onChange={(event) => setAssignedOn(event.target.value)} />
              </label>
              <label>
                <span>Description</span>
                <textarea className={`${control} inc-desc`} rows={4} value={note} onChange={(event) => setNote(event.target.value)} />
              </label>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={closeAssign}>
                CANCEL
              </button>
              <button className="esk-btn-primary" type="submit" disabled={busy}>
                {busy ? "SAVING…" : "SAVE"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {history ? (
        <div className="aq-backdrop" role="dialog" aria-modal="true" aria-labelledby="ai-history-title" onClick={() => setHistory(null)}>
          <div className="aq-modal inc-modal" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="ai-history-title">Incidents</h2>
              <button type="button" aria-label="Close" onClick={() => setHistory(null)}>
                ×
              </button>
            </header>
            <div className="aq-modal-body">
              <p className="ai-student">
                {history.name} <span>{classSection(history)}</span>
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
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyRows.length === 0 ? (
                      <tr>
                        <td colSpan={7}>No incidents assigned.</td>
                      </tr>
                    ) : (
                      historyRows.map((row) => (
                        <tr key={row.id}>
                          <td>{row.assignedOn}</td>
                          <td>{row.incidentName}</td>
                          <td>{incidentScore(row)}</td>
                          <td>{row.note || "NONE"}</td>
                          <td>{row.studentComment || "—"}</td>
                          <td>{row.parentComment || "—"}</td>
                          <td>
                            <button className="esk-btn-ghost" type="button" onClick={() => void removeAssignment(row)}>
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <footer>
              <button className="aq-cancel" type="button" onClick={() => setHistory(null)}>
                CLOSE
              </button>
              <button
                className="esk-btn-primary"
                type="button"
                onClick={() => {
                  setHistory(null);
                  openAssign(history);
                }}
              >
                ASSIGN
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </section>
  );
}
