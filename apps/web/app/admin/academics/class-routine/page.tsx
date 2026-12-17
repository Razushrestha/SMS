"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

type Routine = {
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  periodCount: number;
};

export default function ClassRoutineListPage() {
  const [rows, setRows] = useState<Routine[]>([]);
  const [quick, setQuick] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Routine[]>("/timetable/routines")
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter(
      (row) =>
        row.className.toLowerCase().includes(needle) ||
        row.sectionName.toLowerCase().includes(needle),
    );
  }, [rows, quick]);

  return (
    <section className="vb-page os-page crn-page asg-page">
      <div className="aq-top">
        <h1>Class Routine</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Class Routine</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="aq-card gc-card os-card asg-card">
        <div className="asg-head">
          <h2>Class Routine List</h2>
          <Link className="asg-add" href="/admin/academics/class-routine/create">
            <i className="fa-solid fa-plus" /> Add Class Routine
          </Link>
        </div>
        <label className="aq-quick">
          <i className="fa-solid fa-magnifying-glass" />
          <input value={quick} onChange={(event) => setQuick(event.target.value)} placeholder="SEARCH" />
        </label>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>SL</th>
                <th>Class</th>
                <th>Section</th>
                <th>Periods</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5}>No Data Available in Table</td>
                </tr>
              ) : (
                filtered.map((row, index) => (
                  <tr key={`${row.classId}:${row.sectionId}`}>
                    <td>{index + 1}</td>
                    <td>{row.className}</td>
                    <td>{row.sectionName}</td>
                    <td>{row.periodCount}</td>
                    <td>
                      <Link
                        className="esk-link"
                        href={`/admin/academics/class-routine/create?classId=${encodeURIComponent(row.classId)}&sectionId=${encodeURIComponent(row.sectionId)}`}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
