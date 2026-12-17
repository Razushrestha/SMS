"use client";

import { useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Row = { id: string; incidentId: string; incidentName: string; studentName: string; assignedOn: string };

export default function IncidentWiseReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [incidentId, setIncidentId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Row[]>("/behaviour/assignments")
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, []);

  const types = useMemo(() => [...new Map(rows.map((row) => [row.incidentId, row.incidentName])).entries()], [rows]);
  const filtered = incidentId ? rows.filter((row) => row.incidentId === incidentId) : rows;

  return (
    <StudentChrome topic="Behaviour Records" title="Incident Wise Report" error={error}>
      <div className="aq-card">
        <label className="aq-quick">
          <select className={control} value={incidentId} onChange={(event) => setIncidentId(event.target.value)}>
            <option value="">All incidents</option>
            {types.map(([id, name]) => (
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
              <th>Incident</th>
              <th>Student</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={3}>No Data Available in Table</td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id}>
                  <td>{row.assignedOn}</td>
                  <td>{row.incidentName}</td>
                  <td>{row.studentName}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </StudentChrome>
  );
}
