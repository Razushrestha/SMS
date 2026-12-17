"use client";

import { useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Row = { id: string; incidentName: string; studentName: string; classId: string | null; className: string | null; sectionName: string | null; assignedOn: string };

export default function ClassSectionReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [classId, setClassId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Row[]>("/behaviour/assignments")
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, []);

  const classes = useMemo(() => [...new Map(rows.filter((row) => row.classId).map((row) => [row.classId, row.className])).entries()], [rows]);
  const filtered = classId ? rows.filter((row) => row.classId === classId) : rows;

  return (
    <StudentChrome topic="Behaviour Records" title="Class Section Report" error={error}>
      <div className="aq-card">
        <label className="aq-quick">
          <select className={control} value={classId} onChange={(event) => setClassId(event.target.value)}>
            <option value="">All classes</option>
            {classes.map(([id, name]) => (
              <option key={id as string} value={id as string}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <table className="esk-table aq-table vb-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Class</th>
              <th>Section</th>
              <th>Student</th>
              <th>Incident</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5}>No Data Available in Table</td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id}>
                  <td>{row.assignedOn}</td>
                  <td>{row.className || "—"}</td>
                  <td>{row.sectionName || "—"}</td>
                  <td>{row.studentName}</td>
                  <td>{row.incidentName}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </StudentChrome>
  );
}
