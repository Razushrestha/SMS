"use client";

import { useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Row = { id: string; incidentName: string; studentId: string; studentName: string; className: string | null; assignedOn: string; note: string | null };

export default function StudentIncidentReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Row[]>("/behaviour/assignments")
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, []);

  const students = useMemo(() => [...new Map(rows.map((row) => [row.studentId, row.studentName])).entries()], [rows]);
  const filtered = studentId ? rows.filter((row) => row.studentId === studentId) : rows;

  return (
    <StudentChrome topic="Behaviour Records" title="Student Incident Report" error={error}>
      <div className="aq-card">
        <label className="aq-quick">
          <select className={control} value={studentId} onChange={(event) => setStudentId(event.target.value)}>
            <option value="">All students</option>
            {students.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <table className="esk-table aq-table vb-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Student</th>
              <th>Incident</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4}>No Data Available in Table</td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id}>
                  <td>{row.assignedOn}</td>
                  <td>{row.studentName}</td>
                  <td>{row.incidentName}</td>
                  <td>{row.note || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </StudentChrome>
  );
}
